export interface EventSource {
  id: string;
  revision: number;
  title: string;
  link: string;
  publisher: string;
  publishedAt: number | null;
}

export interface EventClaim {
  kind: 'HEADLINE' | 'KEY' | 'BACKGROUND' | 'UPDATE' | 'CORRECTION' | 'ACTOR';
  status: 'REPORTED' | 'CONFIRMED' | 'DISPUTED';
  text: string;
  sources: string[];
}

export interface NewsEvent {
  id: string;
  title: string;
  version: number;
  updatedAt: number;
  firstReportedAt: number | null;
  confidence: 'LOW' | 'MEDIUM' | 'HIGH';
  claims: EventClaim[];
  sources: EventSource[];
  history: { version: number; reason: 'INITIAL' | 'UPDATE' | 'CORRECTION'; publishedAt: number }[];
  related: { id: string; title: string }[];
}
