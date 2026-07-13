import type { ReactNode } from 'react';
import { NavLink as RouterNavLink } from 'react-router-dom';
import { AppShell, Group, NavLink, Text, ThemeIcon, Indicator } from '@mantine/core';
import {
  IconBuildingWarehouse,
  IconGitMerge,
  IconLayoutDashboard,
  IconUpload,
} from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { api } from '../api/client';

export function AppLayout({ children }: { children: ReactNode }) {
  const [pendingReview, setPendingReview] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const poll = () => {
      api
        .getMetrics()
        .then((m) => {
          if (!cancelled) setPendingReview(m.conflictsPendingReview);
        })
        .catch(() => undefined);
    };
    poll();
    const interval = setInterval(poll, 8000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return (
    <AppShell header={{ height: 56 }} navbar={{ width: 240, breakpoint: 'sm' }} padding="lg">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group gap="xs">
            <ThemeIcon variant="light" color="indigo" size="md" radius="md">
              <IconBuildingWarehouse size={18} />
            </ThemeIcon>
            <Text fw={600}>supplier-golden-record-engine</Text>
          </Group>
          <Text size="xs" c="dimmed">
            demo locale &middot; dati sintetici
          </Text>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
        <NavLink
          component={RouterNavLink}
          to="/"
          end
          label="Dashboard"
          leftSection={<IconLayoutDashboard size={18} />}
        />
        <NavLink
          component={RouterNavLink}
          to="/review-queue"
          label={
            <Indicator
              disabled={pendingReview === 0}
              label={pendingReview}
              size={16}
              color="orange"
              offset={-4}
            >
              <span>Coda di revisione</span>
            </Indicator>
          }
          leftSection={<IconGitMerge size={18} />}
        />
        <NavLink
          component={RouterNavLink}
          to="/ingestion"
          label="Ingestion live"
          leftSection={<IconUpload size={18} />}
        />
      </AppShell.Navbar>

      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  );
}
