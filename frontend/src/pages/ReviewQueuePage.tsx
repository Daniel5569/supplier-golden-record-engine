import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCheck, IconEdit, IconInbox, IconX } from '@tabler/icons-react';
import { api } from '../api/client';
import type { ReviewQueueItem } from '../api/types';
import { ConfidenceBadge } from '../components/ConfidenceBadge';

const FIELD_LABELS: Record<string, string> = {
  ragione_sociale: 'Ragione sociale',
  piva: 'Partita IVA',
  indirizzo: 'Indirizzo',
  numero_dipendenti: 'Numero dipendenti',
  pec: 'PEC',
  codice_ateco: 'Codice ATECO',
};

export function ReviewQueuePage() {
  const [items, setItems] = useState<ReviewQueueItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modifyTarget, setModifyTarget] = useState<ReviewQueueItem | null>(null);
  const [modifyValue, setModifyValue] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = () => {
    api
      .listReviewQueue()
      .then(setItems)
      .catch((err) => setError(String(err)));
  };

  useEffect(load, []);

  async function handle(id: string, action: () => Promise<unknown>, successMessage: string) {
    setBusyId(id);
    try {
      await action();
      notifications.show({ message: successMessage, color: 'teal' });
      setItems((prev) => prev?.filter((i) => i.id !== id) ?? null);
    } catch (err) {
      notifications.show({ message: String(err), color: 'red' });
    } finally {
      setBusyId(null);
    }
  }

  if (error) {
    return (
      <Alert color="red" title="Errore">
        {error}
      </Alert>
    );
  }

  if (!items) {
    return (
      <Group justify="center" mt="xl">
        <Loader />
      </Group>
    );
  }

  return (
    <>
      <Title order={2} mb="md">
        Coda di revisione
      </Title>

      {items.length === 0 && (
        <Stack align="center" gap="xs" mt="xl">
          <IconInbox size={40} className="text-gray-400" />
          <Text c="dimmed">Nessun merge in attesa: tutti i conflitti sono stati risolti automaticamente.</Text>
        </Stack>
      )}

      <Stack gap="md">
        {items.map((item) => (
          <Card key={item.id} withBorder radius="md" padding="lg">
            <Group justify="space-between" mb="xs">
              <Group gap="xs">
                <Anchor component={Link} to={`/suppliers/${item.supplierId}`} fw={600}>
                  {item.supplier?.canonicalName ?? item.supplierId}
                </Anchor>
                <Badge variant="light">{FIELD_LABELS[item.fieldName] ?? item.fieldName}</Badge>
                <ConfidenceBadge confidence={item.confidence} />
              </Group>
              <Group gap="xs">
                <Tooltip label="Accetta il valore proposto">
                  <ActionIcon
                    color="teal"
                    variant="light"
                    loading={busyId === item.id}
                    onClick={() => handle(item.id, () => api.acceptReview(item.id), 'Merge accettato')}
                  >
                    <IconCheck size={16} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label="Modifica manualmente">
                  <ActionIcon
                    variant="light"
                    loading={busyId === item.id}
                    onClick={() => {
                      setModifyTarget(item);
                      setModifyValue(item.proposedValue);
                    }}
                  >
                    <IconEdit size={16} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label="Rifiuta, mantieni il valore corrente">
                  <ActionIcon
                    color="red"
                    variant="light"
                    loading={busyId === item.id}
                    onClick={() => handle(item.id, () => api.rejectReview(item.id), 'Merge rifiutato')}
                  >
                    <IconX size={16} />
                  </ActionIcon>
                </Tooltip>
              </Group>
            </Group>

            <Group gap="xl" mb="xs">
              <div>
                <Text size="xs" c="dimmed">
                  Valore attuale
                </Text>
                <Text>{item.currentValue ?? '—'}</Text>
              </div>
              <div>
                <Text size="xs" c="dimmed">
                  Proposta dell'agente
                </Text>
                <Text fw={600}>{item.proposedValue}</Text>
              </div>
            </Group>

            <Text size="sm" mb="xs">
              {item.reasoning}
            </Text>

            <Group gap="xs">
              {item.candidateSources.map((c, i) => (
                <Badge key={i} variant="outline" size="sm">
                  {c.source}: "{c.value}" ({new Date(c.timestamp).toLocaleDateString('it-IT')})
                </Badge>
              ))}
            </Group>
          </Card>
        ))}
      </Stack>

      <Modal opened={!!modifyTarget} onClose={() => setModifyTarget(null)} title="Modifica valore" centered>
        <TextInput
          label="Nuovo valore"
          value={modifyValue}
          onChange={(e) => setModifyValue(e.currentTarget.value)}
          mb="md"
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setModifyTarget(null)}>
            Annulla
          </Button>
          <Button
            onClick={() => {
              if (!modifyTarget) return;
              const target = modifyTarget;
              setModifyTarget(null);
              handle(target.id, () => api.modifyReview(target.id, modifyValue), 'Valore modificato e applicato');
            }}
          >
            Applica
          </Button>
        </Group>
      </Modal>
    </>
  );
}
