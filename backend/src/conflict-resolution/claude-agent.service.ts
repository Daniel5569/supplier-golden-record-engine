import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';

export interface FieldCandidate {
  source: string;
  value: string;
  timestamp: string;
}

export interface AgentDecision {
  value: string;
  confidence: number;
  reasoning: string;
}

const SYSTEM_PROMPT = `Sei un agente di risoluzione conflitti per un motore di golden record fornitori.
Ricevi un campo dati e due o piu' valori discordanti provenienti da fonti diverse, ciascuno con fonte e timestamp.
Devi scegliere il valore piu' plausibile e restituire ESCLUSIVAMENTE un oggetto JSON con questa forma esatta:
{"value": string, "confidence": number tra 0 e 1, "reasoning": string breve in italiano}
Criteri: preferisci fonti piu' recenti e piu' autorevoli, dati piu' completi e formattati correttamente,
diffida di valori palesemente incompleti o mal formattati. Se non riesci a decidere con sicurezza, assegna
una confidenza bassa (< 0.7) invece di inventare certezza.`;

/**
 * Wraps the Claude API call for ambiguous field conflicts (address, PEC,
 * ATECO code, company-name spelling). Deterministic rules handle everything
 * else upstream in ConflictResolutionService — this agent only sees the
 * genuinely ambiguous cases.
 */
@Injectable()
export class ClaudeAgentService {
  private readonly logger = new Logger(ClaudeAgentService.name);
  private readonly client: Anthropic | null;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('ANTHROPIC_API_KEY');
    this.client = apiKey ? new Anthropic({ apiKey }) : null;
  }

  get isEnabled(): boolean {
    return this.client !== null;
  }

  async decide(fieldName: string, candidates: FieldCandidate[]): Promise<AgentDecision> {
    if (!this.client) {
      return this.fallbackDecision(candidates);
    }

    try {
      const message = await this.client.messages.create({
        model: 'claude-sonnet-5',
        max_tokens: 300,
        system: SYSTEM_PROMPT,
        messages: [
          {
            role: 'user',
            content: `Campo: ${fieldName}\nCandidati:\n${candidates
              .map((c) => `- fonte="${c.source}" valore="${c.value}" timestamp="${c.timestamp}"`)
              .join('\n')}`,
          },
        ],
      });

      const text = message.content.find((block) => block.type === 'text')?.text ?? '';
      const parsed = JSON.parse(this.extractJson(text)) as AgentDecision;
      return {
        value: String(parsed.value),
        confidence: Math.max(0, Math.min(1, Number(parsed.confidence))),
        reasoning: String(parsed.reasoning),
      };
    } catch (err) {
      this.logger.warn(`Claude agent call failed, falling back to heuristic: ${(err as Error).message}`);
      return this.fallbackDecision(candidates);
    }
  }

  private extractJson(text: string): string {
    const match = text.match(/\{[\s\S]*\}/);
    return match ? match[0] : text;
  }

  private fallbackDecision(candidates: FieldCandidate[]): AgentDecision {
    const mostRecent = [...candidates].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    )[0];
    return {
      value: mostRecent.value,
      confidence: 0.55,
      reasoning:
        'Demo mode: nessuna ANTHROPIC_API_KEY configurata. Fallback euristico (valore della fonte piu\' recente) con confidenza volutamente bassa, in attesa di revisione umana.',
    };
  }
}
