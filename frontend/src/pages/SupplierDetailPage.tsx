import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Alert,
  Anchor,
  Badge,
  Card,
  Group,
  Loader,
  Stack,
  Text,
  Timeline,
  Title,
} from '@mantine/core';
import { IconArrowLeft, IconClock, IconGitPullRequest } from '@tabler/icons-react';
import { api } from '../api/client';
import type { SupplierDetail } from '../api/types';
import { ConfidenceBadge } from '../components/ConfidenceBadge';
import { CompletenessBar } from '../components/CompletenessBar';

const FIELD_LABELS: Record<string, string> = {
  ragione_sociale: 'Ragione sociale',
  piva: 'Partita IVA',
  indirizzo: 'Indirizzo',
  numero_dipendenti: 'Numero dipendenti',
  pec: 'PEC',
  codice_ateco: 'Codice ATECO',
};

const FIELD_ORDER = ['ragione_sociale', 'piva', 'indirizzo', 'numero_dipendenti', 'pec', 'codice_ateco'];

const SOURCE_LABELS: Record<string, string> = {
  erp_csv: 'ERP (CSV)',
  data_provider: 'Data provider',
  scraped: 'Scraping',
  human_review_accept: 'Revisione umana',
  human_review_modify: 'Revisione umana (modificato)',
};

export function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<SupplierDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api
      .getSupplier(id)
      .then(setDetail)
      .catch((err) => setError(String(err)));
  }, [id]);

  if (error) {
    return (
      <Alert color="red" title="Errore">
        {error}
      </Alert>
    );
  }

  if (!detail) {
    return (
      <Group justify="center" mt="xl">
        <Loader />
      </Group>
    );
  }

  const { supplier, timeline, pendingReviews } = detail;
  const fieldNames = FIELD_ORDER.filter((f) => timeline[f]?.length);

  return (
    <>
      <Anchor component={Link} to="/" size="sm" mb="md" display="inline-flex" style={{ alignItems: 'center', gap: 4 }}>
        <IconArrowLeft size={14} /> Torna alla dashboard
      </Anchor>

      <Group justify="space-between" align="flex-start" mb="lg">
        <div>
          <Title order={2}>{supplier.canonicalName}</Title>
          <Text c="dimmed" className="mono">
            {supplier.piva ?? 'P.IVA non ancora confermata'}
          </Text>
        </div>
        <Group>
          <CompletenessBar completeness={supplier.completeness} />
          <ConfidenceBadge confidence={supplier.averageConfidence} />
        </Group>
      </Group>

      {pendingReviews.length > 0 && (
        <Alert color="orange" icon={<IconGitPullRequest size={18} />} mb="lg">
          {pendingReviews.length} campo/i di questo fornitore sono in attesa di revisione umana.{' '}
          <Anchor component={Link} to="/review-queue">
            Vai alla coda di revisione
          </Anchor>
        </Alert>
      )}

      <Stack gap="md">
        {fieldNames.map((fieldName) => {
          const entries = [...timeline[fieldName]].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
          );
          const active = entries.find((e) => e.status === 'active');

          return (
            <Card key={fieldName} withBorder radius="md" padding="lg">
              <Group justify="space-between" mb="sm">
                <Text fw={600}>{FIELD_LABELS[fieldName] ?? fieldName}</Text>
                {active && (
                  <Group gap="xs">
                    <Text fw={600}>{active.value}</Text>
                    <ConfidenceBadge confidence={active.confidence} />
                  </Group>
                )}
              </Group>

              <Timeline active={entries.length} bulletSize={20} lineWidth={2}>
                {entries.map((entry) => (
                  <Timeline.Item
                    key={entry.id}
                    bullet={<IconClock size={12} />}
                    title={
                      <Group gap="xs">
                        <Text fw={500} span>
                          {entry.value}
                        </Text>
                        <Badge size="xs" variant="outline" color={entry.status === 'active' ? 'teal' : 'gray'}>
                          {entry.status === 'active' ? 'attivo' : entry.status}
                        </Badge>
                        <Badge size="xs" variant="light">
                          {SOURCE_LABELS[entry.source] ?? entry.source}
                        </Badge>
                        <ConfidenceBadge confidence={entry.confidence} />
                      </Group>
                    }
                  >
                    <Text size="xs" c="dimmed">
                      {new Date(entry.sourceTimestamp).toLocaleString('it-IT')}
                    </Text>
                    {entry.reasoning && (
                      <Text size="sm" mt={4}>
                        {entry.reasoning}
                      </Text>
                    )}
                  </Timeline.Item>
                ))}
              </Timeline>
            </Card>
          );
        })}
      </Stack>
    </>
  );
}
