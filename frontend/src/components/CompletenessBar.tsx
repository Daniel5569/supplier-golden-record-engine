import { Progress, Tooltip } from '@mantine/core';

export function CompletenessBar({ completeness }: { completeness: number }) {
  const pct = Math.round(completeness * 100);
  const color = pct === 100 ? 'teal' : pct >= 60 ? 'indigo' : 'orange';
  return (
    <Tooltip label={`${pct}% dei campi tracciati sono popolati`}>
      <Progress.Root size="lg" radius="xl" w={120}>
        <Progress.Section value={pct} color={color}>
          <Progress.Label>{pct}%</Progress.Label>
        </Progress.Section>
      </Progress.Root>
    </Tooltip>
  );
}
