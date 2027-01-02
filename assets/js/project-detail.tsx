/// <reference types="react" />
/// <reference types="react-dom" />

(function () {
    'use strict';

    if (typeof React === 'undefined' || typeof ReactDOM === 'undefined') {
        console.error('React atau ReactDOM tidak tersedia.');
        return;
    }

    type LocaleKey = 'id' | 'en' | 'ja' | 'zh';
    type ContentLocale = 'id' | 'en';

    type ArticleBlock =
        | { type: 'paragraph'; text: string }
        | { type: 'heading'; level: 2 | 3; text: string }
        | { type: 'list'; items: string[] }
        | { type: 'image'; src: string; alt: string; caption?: string }
        | { type: 'code'; language?: string; code: string }
        | { type: 'callout'; title: string; text: string };

    interface ProjectArticle {
        version: number;
        slug: string;
        contentLanguage: ContentLocale;
        title: string;
        summary: string;
        category: string;
        hero: {
            src: string;
            alt: string;
            caption?: string;
        };
        techStack: string[];
        content: ArticleBlock[];
        links: {
            github?: string | null;
            liveDemo?: string | null;
        };
    }

    interface ProjectDetailLabels {
        documentTitle: string;
        breadcrumb: string;
        technologyHeading: string;
        github: string;
        liveDemo: string;
        backToProjects: string;
        loading: string;
        error: string;
        unavailable: string;
    }

    interface LocaleCatalog {
        locale: LocaleKey;
        pages: {
            projectDetail?: ProjectDetailLabels;
        };
    }

    type PortfolioLocaleEvent = CustomEvent<{ locale: LocaleKey }>;

    type PortfolioWindow = typeof window & {
        PortfolioUi?: Readonly<{
            getLocale(): LocaleKey;
            getCatalog(): LocaleCatalog | null;
        }>;
        PortfolioUiReady?: Promise<void>;
    };

    const ReactDOMClient = ReactDOM as unknown as typeof import('react-dom/client');
    const windowScope = window as PortfolioWindow;

    const DEFAULT_LABELS: ProjectDetailLabels = {
        documentTitle: 'Detail Proyek — Sulu Edward Julianto',
        breadcrumb: 'Proyek',
        technologyHeading: 'Teknologi',
        github: 'Buka GitHub',
        liveDemo: 'Lihat Live Demo',
        backToProjects: 'Kembali ke Semua Proyek',
        loading: 'Memuat studi kasus...',
        error: 'Studi kasus tidak dapat dimuat.',
        unavailable: 'Konten proyek belum tersedia.',
    };

    const normalizeLocale = (value?: string): LocaleKey => {
        if (value === 'en' || value === 'ja' || value === 'zh') return value;
        return 'id';
    };

    const ICON_GLYPHS = {
        chevronRight: {
            viewBox: '0 0 320 512',
            path: 'M310.6 233.4c12.5 12.5 12.5 32.8 0 45.3l-192 192c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3L242.7 256 73.4 86.6c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l192 192z',
        },
        github: {
            viewBox: '0 0 496 512',
            path: 'M165.9 397.4c0 2-2.3 3.6-5.2 3.6-3.3.3-5.6-1.3-5.6-3.6 0-2 2.3-3.6 5.2-3.6 3-.3 5.6 1.3 5.6 3.6zm-31.1-4.5c-.7 2 1.3 4.3 4.3 4.9 2.6 1 5.6 0 6.2-2s-1.3-4.3-4.3-5.2c-2.6-.7-5.5.3-6.2 2.3zm44.2-1.7c-2.9.7-4.9 2.6-4.6 4.9.3 2 2.9 3.3 5.9 2.6 2.9-.7 4.9-2.6 4.6-4.6-.3-1.9-3-3.2-5.9-2.9zM244.8 8C106.1 8 0 113.3 0 252c0 110.9 69.8 205.8 169.5 239.2 12.8 2.3 17.3-5.6 17.3-12.1 0-6.2-.3-40.4-.3-61.4 0 0-70 15-84.7-29.8 0 0-11.4-29.1-27.8-36.6 0 0-22.9-15.7 1.6-15.4 0 0 24.9 2 38.6 25.8 21.9 38.6 58.6 27.5 72.9 20.9 2.3-16 8.8-27.1 16-33.7-55.9-6.2-112.3-14.3-112.3-110.5 0-27.5 7.6-41.3 23.6-58.9-2.6-6.5-11.1-33.3 2.6-67.9 20.9-6.5 69 27 69 27 20-5.6 41.5-8.5 62.8-8.5s42.8 2.9 62.8 8.5c0 0 48.1-33.6 69-27 13.7 34.7 5.2 61.4 2.6 67.9 16 17.7 25.8 31.5 25.8 58.9 0 96.5-58.9 104.2-114.8 110.5 9.2 7.9 17 22.9 17 46.4 0 33.7-.3 75.4-.3 83.6 0 6.5 4.6 14.4 17.3 12.1C428.2 457.8 496 362.9 496 252 496 113.3 383.5 8 244.8 8zM97.2 352.9c-1.3 1-1 3.3.7 5.2 1.6 1.6 3.9 2.3 5.2 1 1.3-1 1-3.3-.7-5.2-1.6-1.6-3.9-2.3-5.2-1zm-10.8-8.1c-.7 1.3.3 2.9 2.3 3.9 1.6 1 3.6.7 4.3-.7.7-1.3-.3-2.9-2.3-3.9-2-.6-3.6-.3-4.3.7zm32.4 35.6c-1.6 1.3-1 4.3 1.3 6.2 2.3 2.3 5.2 2.6 6.5 1 1.3-1.3.7-4.3-1.3-6.2-2.2-2.3-5.2-2.6-6.5-1zm-11.4-14.7c-1.6 1-1.6 3.6 0 5.9 1.6 2.3 4.3 3.3 5.6 2.3 1.6-1.3 1.6-3.9 0-6.2-1.4-2.3-4-3.3-5.6-2z',
        },
        externalLink: {
            viewBox: '0 0 512 512',
            path: 'M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32h82.7L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3V192c0 17.7 14.3 32 32 32s32-14.3 32-32V32c0-17.7-14.3-32-32-32H320zM80 32C35.8 32 0 67.8 0 112V432c0 44.2 35.8 80 80 80H400c44.2 0 80-35.8 80-80V320c0-17.7-14.3-32-32-32s-32 14.3-32 32V432c0 8.8-7.2 16-16 16H80c-8.8 0-16-7.2-16-16V112c0-8.8 7.2-16 16-16H192c17.7 0 32-14.3 32-32s-14.3-32-32-32H80z',
        },
        arrowLeft: {
            viewBox: '0 0 448 512',
            path: 'M9.4 233.4c-12.5 12.5-12.5 32.8 0 45.3l160 160c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L109.2 288 416 288c17.7 0 32-14.3 32-32s-14.3-32-32-32l-306.7 0L214.6 118.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-160 160z',
        },
    } as const;

    const FaIcon: React.FC<{ name: keyof typeof ICON_GLYPHS }> = ({ name }) => {
        const glyph = ICON_GLYPHS[name];
        return (
            <svg className="fa-svg" viewBox={glyph.viewBox} fill="currentColor" aria-hidden="true" focusable="false">
                <path d={glyph.path} />
            </svg>
        );
    };

    const getLabels = (): ProjectDetailLabels => {
        const labels = windowScope.PortfolioUi?.getCatalog()?.pages?.projectDetail;
        return labels || DEFAULT_LABELS;
    };

    const ensureMeta = (selector: string, property: string, value: string): void => {
        let meta = document.head.querySelector<HTMLMetaElement>(selector);
        if (!meta) {
            meta = document.createElement('meta');
            const [attribute, attributeValue] = property.split('=');
            meta.setAttribute(attribute, attributeValue);
            document.head.appendChild(meta);
        }
        meta.content = value;
    };

    const updateArticleMetadata = (article: ProjectArticle): void => {
        const title = `${article.title} — Sulu Edward Julianto`;
        const canonicalUrl = new URL(window.location.pathname, window.location.origin);
        const heroUrl = new URL(article.hero.src, window.location.origin).toString();

        document.title = title;
        ensureMeta('meta[name="description"]', 'name=description', article.summary);
        ensureMeta('meta[property="og:title"]', 'property=og:title', title);
        ensureMeta('meta[property="og:description"]', 'property=og:description', article.summary);
        ensureMeta('meta[name="twitter:title"]', 'name=twitter:title', title);
        ensureMeta('meta[name="twitter:description"]', 'name=twitter:description', article.summary);
        ensureMeta('meta[property="og:type"]', 'property=og:type', 'article');
        ensureMeta('meta[property="og:image"]', 'property=og:image', heroUrl);
        ensureMeta(
            'meta[property="og:locale"]',
            'property=og:locale',
            article.contentLanguage === 'en' ? 'en_US' : 'id_ID',
        );

        let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
        if (!canonical) {
            canonical = document.createElement('link');
            canonical.rel = 'canonical';
            document.head.appendChild(canonical);
        }
        canonical.href = canonicalUrl.toString();

        document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((node) => node.remove());
        for (const language of [article.contentLanguage, 'x-default']) {
            const alternate = document.createElement('link');
            alternate.rel = 'alternate';
            alternate.hreflang = language;
            alternate.href = canonicalUrl.toString();
            document.head.appendChild(alternate);
        }
    };

    const ArticleContent: React.FC<{ blocks: ArticleBlock[] }> = ({ blocks }) => (
        <div className="project-article__content">
            {blocks.map((block, index) => {
                const key = `${block.type}-${index}`;
                if (block.type === 'paragraph') {
                    return <p key={key}>{block.text}</p>;
                }
                if (block.type === 'heading') {
                    return block.level === 3
                        ? <h3 key={key}>{block.text}</h3>
                        : <h2 key={key}>{block.text}</h2>;
                }
                if (block.type === 'list') {
                    return (
                        <ul key={key}>
                            {block.items.map((item, itemIndex) => <li key={`${key}-${itemIndex}`}>{item}</li>)}
                        </ul>
                    );
                }
                if (block.type === 'image') {
                    return (
                        <figure key={key} className="project-article__inline-image">
                            <img src={block.src} alt={block.alt} loading="lazy" />
                            {block.caption && <figcaption>{block.caption}</figcaption>}
                        </figure>
                    );
                }
                if (block.type === 'code') {
                    return (
                        <pre key={key} className="project-article__code" data-language={block.language || 'text'}>
                            <code>{block.code}</code>
                        </pre>
                    );
                }
                if (block.type === 'callout') {
                    return (
                        <aside key={key} className="project-article__callout">
                            <h3>{block.title}</h3>
                            <p>{block.text}</p>
                        </aside>
                    );
                }
                return null;
            })}
        </div>
    );

    const ProjectDetailApp: React.FC = () => {
        const root = document.getElementById('project-detail-root');
        const slug = root?.dataset.projectSlug || '';
        const contentLocale = (root?.dataset.contentLocale || 'id') as ContentLocale;
        const [locale, setLocale] = React.useState<LocaleKey>(() => normalizeLocale(root?.dataset.locale));
        const [article, setArticle] = React.useState<ProjectArticle | null>(null);
        const [categoryLabel, setCategoryLabel] = React.useState('');
        const [labels, setLabels] = React.useState<ProjectDetailLabels>(DEFAULT_LABELS);
        const [error, setError] = React.useState('');

        React.useEffect(() => {
            let active = true;
            const syncLocale = () => {
                if (!active) return;
                setLabels(getLabels());
                setLocale(normalizeLocale(windowScope.PortfolioUi?.getLocale()));
            };
            windowScope.PortfolioUiReady?.then(syncLocale).catch(syncLocale);
            const handleLocale = (event: Event) => {
                const localeEvent = event as PortfolioLocaleEvent;
                setLocale(normalizeLocale(localeEvent.detail?.locale));
                setLabels(getLabels());
            };
            document.addEventListener('portfolio:localechange', handleLocale);
            return () => {
                active = false;
                document.removeEventListener('portfolio:localechange', handleLocale);
            };
        }, []);

        React.useEffect(() => {
            const controller = new AbortController();
            setError('');
            fetch(`/assets/data/project-details/${contentLocale}/${slug}.json`, { signal: controller.signal })
                .then((response) => {
                    if (!response.ok) throw new Error(`${response.status}`);
                    return response.json();
                })
                .then((value: ProjectArticle) => {
                    if (value.slug !== slug || value.contentLanguage !== contentLocale || !Array.isArray(value.content)) {
                        throw new Error('invalid project detail');
                    }
                    setArticle(value);
                })
                .catch((reason) => {
                    if (reason.name !== 'AbortError') setError(labels.unavailable);
                });
            return () => controller.abort();
        }, [contentLocale, labels.unavailable, slug]);

        React.useEffect(() => {
            if (article) updateArticleMetadata(article);
        }, [article, locale]);

        React.useEffect(() => {
            const controller = new AbortController();
            fetch(`/assets/data/categories/projects/project-categories-${locale}.json`, { signal: controller.signal })
                .then((response) => response.ok ? response.json() : [])
                .then((categories: Array<{ id: string; label: string }>) => {
                    const match = categories.find((category) => category.id === article?.category);
                    setCategoryLabel(match?.label || article?.category || '');
                })
                .catch((reason) => {
                    if (reason.name !== 'AbortError') setCategoryLabel(article?.category || '');
                });
            return () => controller.abort();
        }, [article?.category, locale]);

        const projectsUrl = `/projects.html?lang=${locale}`;

        if (error) {
            return <div className="project-detail-state project-detail-state--error">{labels.error} {error}</div>;
        }
        if (!article) {
            return <div className="project-detail-state">{labels.loading}</div>;
        }

        return (
            <article className="project-article" lang={article.contentLanguage}>
                <nav className="project-article__breadcrumb" aria-label={labels.breadcrumb}>
                    <a href={projectsUrl}>{labels.breadcrumb}</a>
                    <FaIcon name="chevronRight" />
                    <span aria-current="page">{article.title}</span>
                </nav>

                <div className="project-article__top-actions">
                    <a href={projectsUrl} className="project-action project-action--back project-action--top">
                        <FaIcon name="arrowLeft" />
                        <span>{labels.backToProjects}</span>
                    </a>
                </div>

                <header className="project-article__header">
                    <span className="project-article__category">{categoryLabel}</span>
                    <h1>{article.title}</h1>
                    <p>{article.summary}</p>
                </header>

                <figure className="project-article__hero">
                    <img src={article.hero.src} alt={article.hero.alt} />
                    {article.hero.caption && <figcaption>{article.hero.caption}</figcaption>}
                </figure>

                {article.techStack.length > 0 && (
                    <section className="project-article__tech" aria-labelledby="project-tech-heading">
                        <h2 id="project-tech-heading">{labels.technologyHeading}</h2>
                        <ul>
                            {article.techStack.map((technology) => <li key={technology}>{technology}</li>)}
                        </ul>
                    </section>
                )}

                <ArticleContent blocks={article.content} />

                <footer className="project-article__actions">
                    {article.links.github && (
                        <a href={article.links.github} target="_blank" rel="noopener noreferrer" className="project-action project-action--github">
                            <FaIcon name="github" />
                            <span>{labels.github}</span>
                        </a>
                    )}
                    {article.links.liveDemo && (
                        <a href={article.links.liveDemo} target="_blank" rel="noopener noreferrer" className="project-action project-action--live">
                            <FaIcon name="externalLink" />
                            <span>{labels.liveDemo}</span>
                        </a>
                    )}
                    <a href={projectsUrl} className="project-action project-action--back">
                        <FaIcon name="arrowLeft" />
                        <span>{labels.backToProjects}</span>
                    </a>
                </footer>
            </article>
        );
    };

    const container = document.getElementById('project-detail-root');
    if (container) ReactDOMClient.createRoot(container).render(<ProjectDetailApp />);
})();
