export type ContactEntry = {
  id: string;
  name: string;
  email: string;
  message: string;
  submittedAt: string;
};

export type BlogPost = {
  slug: string;
  title: string;
  content: string;
  createdAt: string;
};

export type Project = {
  slug: string;
  title: string;
  description: string;
  tech: string[];
  overview: string;
  features: string[];
};

export type TopicSummary = {
  id: number;
  name: string;
  resourceCount: number;
};

export type PracticeNote = {
  id: string;
  content: string;
  createdAt: string;
};

export type Resource = {
  id: string;
  title: string;
  url: string;
  topicId: number;
  topic: string;
  notes: PracticeNote[];
  createdAt: string;
};
