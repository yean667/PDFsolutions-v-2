export type ToolCategory = 'organize' | 'optimize' | 'convert' | 'edit' | 'advanced';

export interface PDFTool {
  id: string;
  slug: string;
  name: string;
  shortDesc: string;
  fullDesc: string;
  category: ToolCategory;
  categoryLabel: string;
  iconName: string;
  accentBg: string;
  darkAccentBg: string;
  accentColor: string;
  popular?: boolean;
  isNew?: boolean;
  metaTitle: string;
  metaDesc: string;
  h1?: string;
  features: string[];
  instructions?: { step: number; title: string; desc: string }[];
  faqs?: { question: string; answer: string }[];
  supportedFormats?: {
    input: string[];
    output: string[];
  };
  privacyNote?: string;
  relatedSlugs?: string[];
}

export interface FaqItem {
  question: string;
  answer: string;
  category: 'general' | 'privacy' | 'tech';
}

export interface BlogArticleSection {
  id: string;
  heading: string;
  paragraphs: string[];
  tips?: string[];
  relatedToolSlug?: string;
  relatedToolName?: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  metaTitle: string;
  metaDesc: string;
  h1: string;
  excerpt: string;
  readTime: string;
  date: string;
  updatedDate?: string;
  author: {
    name: string;
    role: string;
  };
  category: string;
  tableOfContents?: { id: string; title: string }[];
  sections: BlogArticleSection[];
  relatedArticleSlugs?: string[];
  primaryToolSlug?: string;
}
