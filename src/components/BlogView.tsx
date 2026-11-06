import { useEffect, useState } from 'react';
import { BLOG_POSTS } from '../data/blogData';
import { ArrowLeft, ChevronRight, Clock, Calendar, User, ArrowRight, ShieldCheck, Bookmark, Share2, Check } from 'lucide-react';
import { updateSeoTags, getCanonicalUrl } from '../lib/seoConfig';

interface BlogViewProps {
  currentSlug?: string;
  onNavigateBlog: (slug?: string) => void;
  onBackToHome: () => void;
  onSelectTool: (slug: string) => void;
}

export function BlogView({ currentSlug, onNavigateBlog, onBackToHome, onSelectTool }: BlogViewProps) {
  const activePost = currentSlug ? BLOG_POSTS.find((p) => p.slug === currentSlug) : null;
  const [copiedLink, setCopiedLink] = useState(false);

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
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-7 py-10 sm:py-12 animate-fade-in font-sans">
      {/* 1. Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#56608a] mb-6 flex-wrap">
        <a 
          href="/" 
          onClick={(e) => { e.preventDefault(); onBackToHome(); }} 
          className="hover:text-[#101936] transition-colors"
        >
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 text-[#56608a]" />
        {activePost ? (
          <>
            <a 
              href="/blog" 
              onClick={(e) => { e.preventDefault(); onNavigateBlog(); }} 
              className="hover:text-[#101936] transition-colors"
            >
              Blog
            </a>
            <ChevronRight className="w-3.5 h-3.5 text-[#56608a]" />
            <span className="text-[#101936] font-semibold truncate max-w-xs sm:max-w-md" aria-current="page">
              {activePost.title}
            </span>
          </>
        ) : (
          <span className="text-[#101936] font-semibold" aria-current="page">Blog &amp; Guides</span>
        )}
      </nav>

      {activePost ? (
        /* Full Article Reader Layout */
        <article className="space-y-8">
          <div className="bg-white border border-[#dde1f0] rounded-[22px] p-6 sm:p-10">
            {/* Header info */}
            <div className="flex items-center justify-between gap-4 mb-5">
              <a
                href="/blog"
                onClick={(e) => { e.preventDefault(); onNavigateBlog(); }}
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#56608a] hover:text-[#101936]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to All Articles</span>
              </a>

              <button
                onClick={handleShare}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#101936] bg-[#f6f7fb] hover:bg-[#ffd84d] rounded-full transition-colors cursor-pointer"
                title="Share this article"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Link Copied' : 'Share'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#56608a] mb-3.5 font-normal">
              <span className="font-bold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full">
                {activePost.category}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>{activePost.date}</span>
              </span>
              {activePost.updatedDate && (
                <span className="text-[11px] text-[#56608a]">
                  (Updated {activePost.updatedDate})
                </span>
              )}
              <span className="flex items-center gap-1 font-mono">
                <Clock className="w-3.5 h-3.5" />
                <span>{activePost.readTime}</span>
              </span>
            </div>

            {/* Single Clear H1 */}
            <h1 className="font-['Bricolage_Grotesque'] text-[28px] sm:text-[38px] lg:text-[42px] font-extrabold text-[#101936] leading-[1.08] tracking-[-0.025em]">
              {activePost.h1 || activePost.title}
            </h1>

            {/* Author Card */}
            <div className="flex items-center gap-3 mt-5 pt-4 border-t border-[#dde1f0] text-xs text-[#56608a]">
              <div className="w-9 h-9 rounded-full bg-[#ffd84d] flex items-center justify-center text-[#101936] font-bold">
                <User className="w-4 h-4 text-[#101936]" />
              </div>
              <div>
                <p className="font-bold text-[#101936]">{activePost.author.name}</p>
                <p className="text-[11px] text-[#56608a]">{activePost.author.role}</p>
              </div>
            </div>

            {/* Excerpt Lead */}
            <p className="mt-6 text-[15px] sm:text-base text-[#101936] font-normal leading-relaxed bg-[#f6f7fb] p-5 rounded-[16px] border border-[#dde1f0]">
              {activePost.excerpt}
            </p>

            {/* Table of Contents for Long Articles */}
            {activePost.tableOfContents && activePost.tableOfContents.length > 0 && (
              <div className="mt-8 p-5 bg-[#f6f7fb] rounded-[16px] border border-[#dde1f0]">
                <h2 className="font-['Bricolage_Grotesque'] text-xs font-bold uppercase tracking-wider text-[#101936] mb-3 flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 text-[#2f4bff]" />
                  <span>Table of Contents</span>
                </h2>
                <ul className="space-y-1.5 text-xs sm:text-sm">
                  {activePost.tableOfContents.map((item, idx) => (
                    <li key={item.id}>
                      <button
                        onClick={() => scrollToSection(item.id)}
                        className="text-[#2f4bff] hover:text-[#101936] hover:underline text-left cursor-pointer flex items-center gap-2 font-medium"
                      >
                        <span className="font-mono text-[#56608a] text-[11px]">{idx + 1}.</span>
                        <span>{item.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Structured Article Sections */}
            <div className="mt-8 space-y-8 text-sm sm:text-[15.5px] text-[#101936] leading-relaxed">
              {activePost.sections.map((section) => (
                <section key={section.id} id={section.id} data-reveal className="scroll-mt-20">
                  <h2 className="font-['Bricolage_Grotesque'] text-[22px] sm:text-[26px] font-bold text-[#101936] tracking-[-0.02em] mb-3">
                    {section.heading}
                  </h2>
                  <div className="space-y-3.5 text-[#56608a]">
                    {section.paragraphs.map((p, pIdx) => (
                      <p key={pIdx} className="leading-[1.65]">
                        {p}
                      </p>
                    ))}
                  </div>

                  {section.tips && (
                    <div className="mt-4 p-4 bg-[#ffd84d]/35 border border-[#ffd84d] rounded-[14px] text-xs sm:text-[13.5px] text-[#101936]">
                      <span className="font-['Bricolage_Grotesque'] font-bold block mb-1">Pro Tip:</span>
                      <ul className="list-disc pl-4 space-y-1">
                        {section.tips.map((t, tIdx) => (
                          <li key={tIdx}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {section.relatedToolSlug && (
                    <div className="mt-5 p-4 sm:p-5 rounded-[16px] bg-[#f6f7fb] border border-[#dde1f0] flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-bold text-[#2f4bff] uppercase tracking-wider block">
                          Try the Tool
                        </span>
                        <p className="font-['Bricolage_Grotesque'] text-[16px] font-bold text-[#101936]">
                          {section.relatedToolName || 'Use this PDF Tool'}
                        </p>
                      </div>
                      <a
                        href={`/${section.relatedToolSlug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onSelectTool(section.relatedToolSlug!);
                        }}
                        className="btn-pill text-xs px-4 py-2 shrink-0 cursor-pointer"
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
            <div className="mt-10 p-5 rounded-[16px] bg-[#f6f7fb] border border-[#dde1f0] flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-[#2f4bff] shrink-0" />
              <p className="text-xs text-[#56608a] leading-relaxed">
                All tutorials and PDF utilities on PDFSolutions run client-side in your web browser. Documents are never transmitted to cloud servers.
              </p>
            </div>
          </div>

          {/* Related Articles Section */}
          {activePost.relatedArticleSlugs && activePost.relatedArticleSlugs.length > 0 && (
            <div data-reveal className="pt-6 border-t border-[#dde1f0]">
              <h2 className="font-['Bricolage_Grotesque'] text-[22px] font-bold text-[#101936] mb-4 tracking-[-0.015em]">
                Related Articles &amp; Tutorials
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-[14px]">
                {activePost.relatedArticleSlugs.map((slug) => {
                  const relPost = BLOG_POSTS.find((p) => p.slug === slug);
                  if (!relPost) return null;
                  return (
                    <a
                      key={relPost.id}
                      data-reveal
                      href={`/blog/${relPost.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigateBlog(relPost.slug);
                      }}
                      className="bg-white border border-[#dde1f0] rounded-[18px] p-5 hover:border-[#2f4bff] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:shadow-[0_18px_36px_-18px_rgba(16,25,54,0.22)] flex flex-col justify-between block group"
                    >
                      <div>
                        <span className="inline-block text-[11px] font-bold text-[#101936] bg-[#ffd84d] px-2.5 py-0.5 rounded-full mb-2">
                          {relPost.category}
                        </span>
                        <h3 className="font-['Bricolage_Grotesque'] text-[16px] font-bold text-[#101936] leading-snug">
                          {relPost.title}
                        </h3>
                        <p className="text-xs text-[#56608a] mt-1.5 line-clamp-2 leading-relaxed">
                          {relPost.excerpt}
                        </p>
                      </div>
                      <span className="mt-4 text-xs font-semibold text-[#2f4bff] flex items-center gap-1 group-hover:translate-x-1.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]">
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
          <div data-reveal className="max-w-2xl mb-8">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#101936] bg-[#ffd84d] px-3 py-1 rounded-full mb-3">
              <span>Knowledge Base · Engineering, Tutorials &amp; Document Security</span>
            </div>
            <h1 className="font-['Bricolage_Grotesque'] text-[34px] sm:text-[46px] font-extrabold text-[#101936] tracking-[-0.025em] leading-[1.06]">
              PDFSolutions Guides &amp; Insights
            </h1>
            <p className="mt-2 text-[16px] text-[#56608a] font-normal leading-relaxed">
              Step-by-step tutorials on document merging, compression, formatting, OCR, and local in-browser security.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[14px]">
            {BLOG_POSTS.map((post) => (
              <a
                key={post.id}
                data-reveal
                href={`/blog/${post.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateBlog(post.slug);
                }}
                className="bg-white border border-[#dde1f0] rounded-[18px] p-6 hover:border-[#2f4bff] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:shadow-[0_18px_36px_-18px_rgba(16,25,54,0.22)] flex flex-col justify-between group block"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#56608a] mb-3 font-normal">
                    <span className="font-bold text-[#101936] bg-[#ffd84d] px-2.5 py-0.5 rounded-full">
                      {post.category}
                    </span>
                    <span className="font-mono text-[11px] text-[#56608a]">{post.readTime}</span>
                  </div>
                  <h2 className="font-['Bricolage_Grotesque'] text-[18px] font-bold text-[#101936] leading-snug tracking-[-0.015em]">
                    {post.title}
                  </h2>
                  <p className="mt-2 text-[13.5px] text-[#56608a] font-normal line-clamp-3 leading-[1.45]">
                    {post.excerpt}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-[#dde1f0] mt-4 flex items-center justify-between text-xs text-[#56608a]">
                  <span>{post.date}</span>
                  <span className="font-semibold text-[#2f4bff] flex items-center gap-1 group-hover:translate-x-1.5 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]">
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
