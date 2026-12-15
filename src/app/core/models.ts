export interface OcrWord {
  text: string;
  conf: number; // 0–100
}

/** A paragraph is a list of lines, each line a list of words. */
export type OcrParagraph = OcrWord[][];

export interface DocItem {
  id: string;
  kind: 'doc';
  name: string;
  imageUrl: string | null;
  status: 'processing' | 'ready' | 'error';
  progress: number; // 0–1
  paragraphs: OcrParagraph[];
  simplified?: string[];
  sample?: boolean;
  createdAt: number;
  error?: string;
}

export interface Cue {
  id: string;
  start: number; // seconds
  end: number;
  speaker: string;
  text: string;
  flagged?: boolean;
  aiText?: string;
}

export interface MediaItem {
  id: string;
  kind: 'media';
  name: string;
  mediaUrl: string;
  mediaType: 'video' | 'audio';
  status: 'ready' | 'empty';
  cues: Cue[];
  sample?: boolean;
  createdAt: number;
}

export interface LiveItem {
  id: string;
  kind: 'live';
  name: string;
  cues: Cue[];
  sample?: boolean;
  createdAt: number;
}

export type LibraryItem = DocItem | MediaItem | LiveItem;

export type ContributionType = 'transcript' | 'ocr' | 'tts' | 'simplify';
export type ContributionStatus = 'pending' | 'accepted' | 'rejected' | 'second';

export interface Contribution {
  id: string;
  type: ContributionType;
  source: string;
  location: string;
  aiText: string;
  proposedText: string;
  consent: boolean;
  status: ContributionStatus;
  note: string;
  createdAt: number;
  mine?: boolean;
}
