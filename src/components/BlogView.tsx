import { useEffect } from 'react';
import { BLOG_POSTS, TOOLS } from '../data/toolsData';
import { BlogPost } from '../types';
import { ArrowLeft, ChevronRight, Clock, Calendar, User, ArrowRight, ShieldCheck, Bookmark, Share2 } from 'lucide-react';
import { updateSeoTags, getCanonicalUrl } from '../lib/seoConfig';

interface BlogViewProps {
  currentSlug?: string;
  onNavigateBlog: (slug?: string) => void;
  onBackToHome: () => void;
  onSelectTool: (slug: string) => void;
}

export function BlogView({ currentSlug, onNavigateBlog, onBackToHome, onSelectTool }: BlogViewProps) {
  const activePost = currentSlug ? BLOG_POSTS.find((p) => p.slug === currentSlug) : null;

  // Sync SEO metadata when viewing article or blog listing
  useEffect(() => {
    if (activePost) {
      updateSeoTags({
        title: activePost.metaTitle || `${activePost.title} | PDFSolutions Blog`,
        description: activePost.metaDesc || activePost.excerpt,
        path: `/blog/${activePost.slug}`,
        ogType: 'article',
        articlePublishedTime: activePost.date,
        articleModifiedTime: activePost.updatedDate || activePost.date,
        articleAuthor: activePost.author.name,
        articleSection: activePost.category,
      });

      // Inject BlogPosting JSON-LD
      const existingJsonLd = document.getElementById('blog-post-schema');
      if (existingJsonLd) existingJsonLd.remove();

      const script = document.createElement('script');
      script.id = 'blog-post-schema';
      script.type = 'application/ld+json';
      const structuredData = {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: activePost.h1 || activePost.title,
        description: activePost.metaDesc,
        datePublished: activePost.date,
        dateModified: activePost.updatedDate || activePost.date,
        author: {
          '@type': 'Person',
          name: activePost.author.name,
          jobTitle: activePost.author.role,
        },
        publisher: {
          '@type': 'Organization',
          name: 'PDFSolutions',
          url: getCanonicalUrl('/'),
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': getCanonicalUrl(`/blog/${activePost.slug}`),
        },
      };
      script.text = JSON.stringify(structuredData);
      document.head.appendChild(script);

      return () => {
        const tag = document.getElementById('blog-post-schema');
        if (tag) tag.remove();
      };
    } else {
      updateSeoTags({
        title: 'PDF Guides & Document Insights Blog | PDFSolutions',
        description: 'Explore step-by-step guides on PDF merging, compression, conversion, optical character recognition, and client-side document security.',
        path: '/blog',
        ogType: 'website',
      });
    }
  }, [activePost]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleShare = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      alert('Article link copied to clipboard!');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-in font-sans">
      {/* 1. Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#667085] mb-6 flex-wrap">
        <a 
          href="/" 
          onClick={(e) => { e.preventDefault(); onBackToHome(); }} 
          className="hover:text-[#202938] transition-colors"
        >
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
        {activePost ? (
          <>
            <a 
              href="/blog" 
              onClick={(e) => { e.preventDefault(); onNavigateBlog(); }} 
              className="hover:text-[#202938] transition-colors"
            >
              Blog
            </a>
            <ChevronRight className="w-3.5 h-3.5 text-[#98A2B3]" />
            <span className="text-[#202938] font-medium truncate max-w-xs sm:max-w-md" aria-current="page">
              {activePost.title}
            </span>
          </>
        ) : (
          <span className="text-[#202938] font-medium" aria-current="page">Blog & Guides</span>
        )}
      </nav>

      {activePost ? (
        /* Full Article Reader Layout */
        <article className="space-y-8">
          <div className="bg-white border border-[#DFE2DF] rounded-2xl p-6 sm:p-10 shadow-2xs">
            {/* Header info */}
            <div className="flex items-center justify-between gap-4 mb-4">
              <a
                href="/blog"
                onClick={(e) => { e.preventDefault(); onNavigateBlog(); }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3867C8] hover:text-[#2E57AD] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to All Articles</span>
              </a>

              <button
                onClick={handleShare}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#667085] hover:text-[#202938] bg-[#F0F1ED] hover:bg-[#E8EDF5] rounded-md transition-colors cursor-pointer"
                title="Share this article"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#667085] mb-3 font-normal">
              <span className="font-semibold text-[#3867C8] bg-[#EDF3FF] px-2.5 py-0.5 rounded-full">
                {activePost.category}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>{activePost.date}</span>
              </span>
              {activePost.updatedDate && (
                <span className="text-[11px] text-[#98A2B3]">
                  (Updated {activePost.updatedDate})
                </span>
              )}
              <span className="flex items-center gap-1 font-mono">
                <Clock className="w-3.5 h-3.5" />
                <span>{activePost.readTime}</span>
              </span>
            </div>

            {/* Single Clear H1 */}
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#202938] leading-tight tracking-tight">
              {activePost.h1 || activePost.title}
            </h1>

            {/* Author Card */}
            <div className="flex items-center gap-3 mt-4 pt-4 border-t border-[#DFE2DF] text-xs text-[#667085]">
              <div className="w-8 h-8 rounded-full bg-[#EDF3FF] border border-[#3867C8]/20 flex items-center justify-center text-[#3867C8] font-semibold">
                <User className="w-4 h-4 text-[#3867C8]" />
              </div>
              <div>
                <p className="font-semibold text-[#202938]">{activePost.author.name}</p>
                <p className="text-[11px] text-[#98A2B3]">{activePost.author.role}</p>
              </div>
            </div>

            {/* Excerpt Lead */}
            <p className="mt-6 text-[15px] sm:text-base text-[#202938]/90 font-normal leading-relaxed italic bg-[#F0F1ED]/50 p-4 rounded-xl border border-[#DFE2DF]">
              {activePost.excerpt}
            </p>

            {/* Table of Contents for Long Articles */}
            {activePost.tableOfContents && activePost.tableOfContents.length > 0 && (
              <div className="mt-8 p-5 bg-[#F0F1ED] rounded-xl border border-[#DFE2DF]">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#667085] mb-3 flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 text-[#3867C8]" />
                  <span>Table of Contents</span>
                </h2>
                <ul className="space-y-1.5 text-xs sm:text-sm">
                  {activePost.tableOfContents.map((item, idx) => (
                    <li key={item.id}>
                      <button
                        onClick={() => scrollToSection(item.id)}
                        className="text-[#3867C8] hover:text-[#2E57AD] hover:underline text-left cursor-pointer flex items-center gap-2"
                      >
                        <span className="font-mono text-[#98A2B3] text-[11px]">{idx + 1}.</span>
                        <span>{item.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Structured Article Sections */}
            <div className="mt-8 space-y-8 text-sm sm:text-[15px] text-[#202938] leading-relaxed">
              {activePost.sections.map((section) => (
                <section key={section.id} id={section.id} className="scroll-mt-20">
                  <h2 className="text-xl sm:text-2xl font-semibold text-[#202938] tracking-tight mb-3">
                    {section.heading}
                  </h2>
                  <div className="space-y-3.5 text-[#202938]/90">
                    {section.paragraphs.map((p, pIdx) => (
                      <p key={pIdx} className="leading-relaxed">
                        {p}
                      </p>
                    ))}
                  </div>

                  {section.tips && (
                    <div className="mt-3.5 p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-lg text-xs sm:text-[13px] text-emerald-950">
                      <span className="font-semibold block mb-1">Pro Tip:</span>
                      <ul className="list-disc pl-4 space-y-1 text-emerald-900">
                        {section.tips.map((t, tIdx) => (
                          <li key={tIdx}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {section.relatedToolSlug && (
                    <div className="mt-4 p-4 rounded-xl bg-[#EDF3FF] border border-[#3867C8]/20 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-semibold text-[#3867C8] uppercase tracking-wider block">
                          Try the Tool
                        </span>
                        <p className="text-xs sm:text-sm font-semibold text-[#202938]">
                          {section.relatedToolName || 'Use this PDF Tool'}
                        </p>
                      </div>
                      <a
                        href={`/${section.relatedToolSlug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onSelectTool(section.relatedToolSlug!);
                        }}
                        className="h-8 px-3.5 bg-[#3867C8] hover:bg-[#2E57AD] text-white text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        <span>Open Tool</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </section>
              ))}
            </div>

            {/* In-Browser Security Reassurance Badge */}
            <div className="mt-10 p-5 rounded-xl bg-white border border-[#DFE2DF] flex items-center gap-3 shadow-2xs">
              <ShieldCheck className="w-5 h-5 text-[#16845B] shrink-0" />
              <p className="text-xs text-[#667085] leading-relaxed">
                All tutorials and PDF utilities on PDFSolutions run client-side in your web browser. Documents are never transmitted to cloud servers.
              </p>
            </div>
          </div>

          {/* Related Articles Section */}
          {activePost.relatedArticleSlugs && activePost.relatedArticleSlugs.length > 0 && (
            <div className="pt-6 border-t border-[#DFE2DF]">
              <h2 className="text-lg font-semibold text-[#202938] mb-4 tracking-tight">
                Related Articles & Tutorials
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activePost.relatedArticleSlugs.map((slug) => {
                  const relPost = BLOG_POSTS.find((p) => p.slug === slug);
                  if (!relPost) return null;
                  return (
                    <a
                      key={relPost.id}
                      href={`/blog/${relPost.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigateBlog(relPost.slug);
                      }}
                      className="bg-white border border-[#DFE2DF] rounded-xl p-4 hover:border-[#3867C8]/50 transition-colors flex flex-col justify-between block group shadow-2xs"
                    >
                      <div>
                        <span className="text-[11px] font-semibold text-[#3867C8] block mb-1">
                          {relPost.category}
                        </span>
                        <h3 className="text-sm font-semibold text-[#202938] group-hover:text-[#3867C8] transition-colors leading-snug">
                          {relPost.title}
                        </h3>
                        <p className="text-xs text-[#667085] mt-1.5 line-clamp-2 leading-relaxed">
                          {relPost.excerpt}
                        </p>
                      </div>
                      <span className="mt-3 text-xs font-medium text-[#3867C8] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                        Read guide <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </article>
      ) : (
        /* Blog Index Listing */
        <div>
          <div className="max-w-2xl mb-8">
            <div className="flex items-center gap-2 text-xs font-medium text-[#667085] mb-2">
              <span className="text-[#3867C8] font-semibold">Knowledge Base</span>
              <span aria-hidden="true">·</span>
              <span>Engineering, Tutorials & Document Security</span>
            </div>
            <h1 className="text-[28px] sm:text-[36px] font-semibold text-[#202938] tracking-tight leading-tight">
              PDFSolutions Guides & Insights
            </h1>
            <p className="mt-1.5 text-[15px] text-[#667085] font-normal leading-relaxed">
              Step-by-step tutorials on document merging, compression, formatting, OCR, and local in-browser security.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {BLOG_POSTS.map((post) => (
              <a
                key={post.id}
                href={`/blog/${post.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateBlog(post.slug);
                }}
                className="bg-white border border-[#DFE2DF] rounded-xl p-5 hover:border-[#3867C8]/50 hover:shadow-md hover:shadow-[#3867C8]/5 transition-all duration-150 flex flex-col justify-between group block"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#667085] mb-2.5 font-normal">
                    <span className="font-semibold text-[#3867C8] bg-[#EDF3FF] px-2 py-0.5 rounded">
                      {post.category}
                    </span>
                    <span className="font-mono text-[11px] text-[#98A2B3]">{post.readTime}</span>
                  </div>
                  <h2 className="text-[15px] font-semibold text-[#202938] group-hover:text-[#3867C8] transition-colors leading-snug">
                    {post.title}
                  </h2>
                  <p className="mt-2 text-[13px] text-[#667085] font-normal line-clamp-3 leading-relaxed">
                    {post.excerpt}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#DFE2DF] mt-4 flex items-center justify-between text-xs text-[#667085]">
                  <span>{post.date}</span>
                  <span className="font-medium text-[#3867C8] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    Read article <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
