import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  FileInput,
  Group,
  Indicator,
  ScrollArea,
  SimpleGrid,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconFileTypeCsv, IconUpload } from '@tabler/icons-react';
import { api } from '../api/client';
import { useIngestionFeed } from '../hooks/useIngestionFeed';
import { useIngestionFeedStore } from '../store/ingestionFeedStore';

const SOURCE_COLORS: Record<string, string> = {
  erp_csv: 'blue',
  data_provider: 'grape',
  scraped: 'orange',
};

function Counter({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <Card withBorder padding="md" radius="md">
      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
        {label}
      </Text>
      <Text key={value} size="32px" fw={700} c={color} className="count-pulse">
        {value}
      </Text>
    </Card>
  );
}

export function LiveIngestionPage() {
  useIngestionFeed();
  const { events, ingestedCount, duplicatesCollapsed, autoResolvedCount, sentToReviewCount, connected } =
    useIngestionFeedStore();
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.uploadCsv(file);
      notifications.show({ message: `${res.ingested} righe inviate alla pipeline`, color: 'teal' });
      setFile(null);
    } catch (err) {
      notifications.show({ message: String(err), color: 'red' });
    } finally {
      setUploading(false);
    }
  }

  async function handleScrapedBatch() {
    try {
      await api.ingestScraped();
      notifications.show({ message: 'Batch di scraping inviato alla pipeline', color: 'teal' });
    } catch (err) {
      notifications.show({ message: String(err), color: 'red' });
    }
  }

  return (
    <>
      <Group justify="space-between" mb="md">
        <Title order={2}>Ingestion live</Title>
        <Indicator color={connected ? 'teal' : 'red'} processing={connected}>
          <Text size="sm" c="dimmed">
            {connected ? 'Connesso al feed' : 'Disconnesso'}
          </Text>
        </Indicator>
      </Group>

      <Group mb="xl" align="flex-end">
        <FileInput
          label="Carica CSV demo (fonte ERP)"
          placeholder="seed/fixtures/demo-upload.csv"
          leftSection={<IconFileTypeCsv size={16} />}
          value={file}
          onChange={setFile}
          accept=".csv"
          w={320}
        />
        <Button leftSection={<IconUpload size={16} />} loading={uploading} onClick={handleUpload} disabled={!file}>
          Carica
        </Button>
        <Button variant="light" onClick={handleScrapedBatch}>
          Simula batch scraping
        </Button>
      </Group>

      <SimpleGrid cols={{ base: 2, md: 4 }} mb="xl">
        <Counter label="Ingeriti in sessione" value={ingestedCount} />
        <Counter label="Duplicati collassati" value={duplicatesCollapsed} color="indigo" />
        <Counter label="Conflitti auto-risolti" value={autoResolvedCount} color="teal" />
        <Counter label="Inviati in revisione" value={sentToReviewCount} color="orange" />
      </SimpleGrid>

      <Card withBorder radius="md" padding="lg">
        <Text fw={600} mb="sm">
          Flusso pipeline in tempo reale
        </Text>
        <ScrollArea h={420}>
          {events.length === 0 && (
            <Text c="dimmed" ta="center" mt="xl">
              In attesa di eventi... carica un CSV o simula un batch di scraping.
            </Text>
          )}
          {events.map((event, i) => (
            <Group key={`${event.rawEventSourceId}-${event.type}-${i}`} justify="space-between" py={6} className="feed-row-enter"
              style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
              <Group gap="xs">
                <Badge color={SOURCE_COLORS[event.source] ?? 'gray'} variant="light" size="sm">
                  {event.source}
                </Badge>
                <Text size="sm">{event.supplierName ?? event.rawEventSourceId}</Text>
                {event.type === 'processed' && event.wasDuplicate && (
                  <Badge color="indigo" size="xs" variant="outline">
                    duplicato collassato
                  </Badge>
                )}
                {event.type === 'processed' && !!event.conflictsAutoResolved && (
                  <Badge color="teal" size="xs" variant="outline">
                    {event.conflictsAutoResolved} conflitto/i auto-risolti
                  </Badge>
                )}
                {event.type === 'processed' && !!event.conflictsSentToReview && (
                  <Badge color="orange" size="xs" variant="outline">
                    {event.conflictsSentToReview} in revisione
                  </Badge>
                )}
                {event.type === 'ingested' && (
                  <Badge color="gray" size="xs" variant="dot">
                    ingerito
                  </Badge>
                )}
              </Group>
              <Text size="xs" c="dimmed">
                {new Date(event.timestamp).toLocaleTimeString('it-IT')}
              </Text>
            </Group>
          ))}
        </ScrollArea>
      </Card>
    </>
  );
}
