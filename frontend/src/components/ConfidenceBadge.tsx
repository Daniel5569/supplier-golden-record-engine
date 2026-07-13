import { Badge } from '@mantine/core';

function colorFor(confidence: number): string {
  if (confidence >= 0.85) return 'teal';
  if (confidence >= 0.7) return 'blue';
  if (confidence >= 0.5) return 'yellow';
  return 'red';
}

export function ConfidenceBadge({ confidence }: { confidence: number }) {
  return (
    <Badge color={colorFor(confidence)} variant="light" radius="sm">
      {(confidence * 100).toFixed(0)}%
    </Badge>
  );
}
