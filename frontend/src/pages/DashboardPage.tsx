import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Anchor,
  Card,
  Group,
  Loader,
  SimpleGrid,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconAlertCircle, IconSearch } from '@tabler/icons-react';
import { api } from '../api/client';
import type { DashboardMetrics, SupplierListItem } from '../api/types';
import { ConfidenceBadge } from '../components/ConfidenceBadge';
import { CompletenessBar } from '../components/CompletenessBar';

function MetricCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card withBorder padding="lg" radius="md">
      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
        {label}
      </Text>
      <Text size="28px" fw={700} mt={4}>
        {value}
      </Text>
      {sub && (
        <Text size="xs" c="dimmed" mt={2}>
          {sub}
        </Text>
      )}
    </Card>
  );
}

export function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [suppliers, setSuppliers] = useState<SupplierListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    Promise.all([api.getMetrics(), api.listSuppliers()])
      .then(([m, s]) => {
        setMetrics(m);
        setSuppliers(s);
      })
      .catch((err) => setError(String(err)));
  }, []);

  if (error) {
    return (
      <Alert color="red" icon={<IconAlertCircle />} title="Backend non raggiungibile">
        {error}
        <Text size="sm" mt={4}>
          Verifica che il backend sia in esecuzione (docker-compose up) e che il seed sia stato lanciato.
        </Text>
      </Alert>
    );
  }

  if (!metrics || !suppliers) {
    return (
      <Group justify="center" mt="xl">
        <Loader />
      </Group>
    );
  }

  const filtered = suppliers.filter(
    (s) =>
      s.canonicalName.toLowerCase().includes(query.toLowerCase()) ||
      (s.piva ?? '').includes(query),
  );

  return (
    <>
      <Title order={2} mb="md">
        Dashboard fornitori
      </Title>

      <SimpleGrid cols={{ base: 2, md: 5 }} mb="xl">
        <MetricCard label="Record ingeriti" value={String(metrics.totalIngested)} />
        <MetricCard label="Fornitori (golden record)" value={String(metrics.totalSuppliers)} />
        <MetricCard
          label="Duplicati collassati"
          value={String(metrics.duplicatesCollapsed)}
          sub={`${(metrics.dedupRate * 100).toFixed(0)}% tasso di dedup`}
        />
        <MetricCard label="Conflitti auto-risolti" value={String(metrics.conflictsAutoResolved)} />
        <MetricCard
          label="In coda di revisione"
          value={String(metrics.conflictsPendingReview)}
          sub={`${metrics.conflictsSentToReview} inviati in totale`}
        />
      </SimpleGrid>

      <TextInput
        placeholder="Cerca per ragione sociale o P.IVA..."
        leftSection={<IconSearch size={16} />}
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
        mb="md"
        maw={420}
      />

      <Table verticalSpacing="sm" highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Ragione sociale</Table.Th>
            <Table.Th>P.IVA</Table.Th>
            <Table.Th>Completezza</Table.Th>
            <Table.Th>Confidenza media</Table.Th>
            <Table.Th>Aggiornato</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {filtered.map((s) => (
            <Table.Tr key={s.id}>
              <Table.Td>
                <Anchor component={Link} to={`/suppliers/${s.id}`} fw={500}>
                  {s.canonicalName}
                </Anchor>
              </Table.Td>
              <Table.Td className="mono">{s.piva ?? '—'}</Table.Td>
              <Table.Td>
                <CompletenessBar completeness={s.completeness} />
              </Table.Td>
              <Table.Td>
                <ConfidenceBadge confidence={s.averageConfidence} />
              </Table.Td>
              <Table.Td>
                <Text size="sm" c="dimmed">
                  {new Date(s.updatedAt).toLocaleString('it-IT')}
                </Text>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      {filtered.length === 0 && (
        <Text c="dimmed" ta="center" mt="xl">
          Nessun fornitore trovato. Lancia il seed o carica un CSV dalla pagina "Ingestion live".
        </Text>
      )}
    </>
  );
}
