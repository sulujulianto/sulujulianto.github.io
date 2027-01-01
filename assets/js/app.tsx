/// <reference types="react" />
/// <reference types="react-dom" />

interface ProjectCategoryDefinition {
    id: string;
    label: string;
}

interface ProjectCategoryApi {
    buildCategoryList(list: ProjectCategoryDefinition[] | undefined, fallbackLabel: string): ProjectCategoryDefinition[];
    selectAvailableCategories(
        definitions: ProjectCategoryDefinition[],
        usedCategoryIds: Array<string | undefined>,
        fallbackLabel: string,
    ): ProjectCategoryDefinition[];
}

const projectCategoryApi: ProjectCategoryApi = (() => {
    const buildCategoryList = (
        list: ProjectCategoryDefinition[] | undefined,
        fallbackLabel: string,
    ): ProjectCategoryDefinition[] => {
        const fallback: ProjectCategoryDefinition = { id: '*', label: fallbackLabel };
        const seen = new Set<string>();
        const cleaned: ProjectCategoryDefinition[] = [];

        if (Array.isArray(list)) {
            list.forEach((item) => {
                if (!item || typeof item.id !== 'string' || typeof item.label !== 'string') return;
                const id = item.id.trim();
                const label = item.label.trim();
                if (!id || !label || seen.has(id)) return;
                cleaned.push({ id, label });
                seen.add(id);
            });
        }

        return [fallback, ...cleaned.filter((category) => category.id !== fallback.id)];
    };

    const selectAvailableCategories = (
        definitions: ProjectCategoryDefinition[],
        usedCategoryIds: Array<string | undefined>,
        fallbackLabel: string,
    ): ProjectCategoryDefinition[] => {
        const used = new Set(
            usedCategoryIds
                .filter((id): id is string => typeof id === 'string')
                .map((id) => id.trim())
                .filter(Boolean),
        );
        const result: ProjectCategoryDefinition[] = [];
        const seen = new Set<string>();

        definitions.forEach((category) => {
            if (category.id === '*' || used.has(category.id)) {
                result.push(category);
                seen.add(category.id);
            }
        });

        used.forEach((id) => {
            if (seen.has(id)) return;
            result.push({ id, label: id });
            seen.add(id);
        });

        if (!seen.has('*')) result.unshift({ id: '*', label: fallbackLabel });
        return result;
    };

    return Object.freeze({ buildCategoryList, selectAvailableCategories });
})();

if (typeof globalThis !== 'undefined') {
    Object.defineProperty(globalThis, 'PortfolioProjectCategories', {
        value: projectCategoryApi,
        configurable: true,
    });
}

(function () {
    'use strict';
    if (typeof React === 'undefined' || typeof ReactDOM === 'undefined') {
        console.error('React atau ReactDOM tidak tersedia.');
        return;
    }
    const ReactDOMClient = ReactDOM as unknown as typeof import('react-dom/client');

    type LocaleKey = 'id' | 'en' | 'ja' | 'zh';

    type PortfolioLocaleEvent = CustomEvent<{ locale: LocaleKey }>;

    type PortfolioRuntimeWindow = typeof window & {
        PortfolioUi?: Readonly<{
            getCatalog(): unknown;
        }>;
        PortfolioUiReady?: Promise<void>;
    };

    interface ProjectItem {
        title: string;
        description: string;
        slug: string;
        status: 'published' | 'in-development';
        category?: string;
        imageUrl: string;
        githubUrl?: string;
        liveUrl?: string;
        techStack?: string[];
        dateAdded?: string;
        isFeatured?: boolean;
    }

    interface CertificateItem {
        title: string;
        description: string;
        category?: string;
        imageUrl: string;
        link: string;
        tanggalTerbit?: string;
        tanggalKadaluarsa?: string;
        fullImageUrl?: string;
        isFeatured?: boolean;
    }

    interface AboutImageItem {
        src: string;
        alt?: string;
        caption?: string;
    }

    interface TimelineItem {
        id: string;
        start: string;
        end?: string | null;
        title: string;
        organization: string;
        location: string;
        description?: string;
        highlights?: string[];
        links?: Array<{
            label: string;
            url: string;
        }>;
    }

    interface HistoryData {
        experience: TimelineItem[];
        educationAndTraining: TimelineItem[];
    }

    interface HistoryLabels {
        experience: string;
        educationAndTraining: string;
        emptyExperience: string;
        emptyEducationAndTraining: string;
        unavailable: string;
        present: string;
        gallery: string;
    }

    type SkillStatus = 'activeDevelopment' | 'planned';

    interface SkillDefinition {
        id: string;
        label: string;
        labelKey?: string;
        icon: string;
        status?: SkillStatus;
        darkInvert?: boolean;
    }

    interface SkillGroupDefinition {
        id: string;
        headingKey: string;
        skills: SkillDefinition[];
    }

    interface SkillsData {
        version: number;
        groups: SkillGroupDefinition[];
    }

    interface ComponentLabels {
        issued: string;
        expires: string;
        techStack: string;
        loading: string;
        error: string;
        empty: string;
        viewAll: string;
        readProject: string;
        inDevelopment: string;
    }

    type CategoryDefinition = ProjectCategoryDefinition;

    const ALL_CATEGORY_LABEL: Record<LocaleKey, string> = {
        id: 'Semua',
        en: 'All',
        ja: 'すべて',
        zh: '全部',
    };

    const buildCategoryList = projectCategoryApi.buildCategoryList;

    const normalizeLocale = (value?: string): LocaleKey => {
        const locale = (value || 'id').toLowerCase();
        if (locale === 'ja' || locale === 'jp') return 'ja';
        if (locale === 'zh' || locale === 'cn') return 'zh';
        if (locale === 'en') return 'en';
        return 'id';
    };

    const usePortfolioLocale = (container: HTMLElement | null): LocaleKey => {
        const [locale, setLocale] = React.useState<LocaleKey>(() => normalizeLocale(container?.dataset.locale));

        React.useEffect(() => {
            const handleLocaleChange = (event: Event) => {
                const localeEvent = event as PortfolioLocaleEvent;
                setLocale(normalizeLocale(localeEvent.detail?.locale));
            };
            document.addEventListener('portfolio:localechange', handleLocaleChange);
            return () => document.removeEventListener('portfolio:localechange', handleLocaleChange);
        }, []);

        return locale;
    };

    const resolveAssetUrl = (value?: string): string => {
        if (!value) return '';
        if (/^(?:https?:|data:|blob:|#|\/)/i.test(value)) return value;
        const rootRelative = value.replace(/^(?:\.\.\/)+/, '').replace(/^\.\//, '');
        return new URL(rootRelative, document.baseURI).toString();
    };

    const isDisplayableItem = (item: { title?: string }) => {
        return typeof item.title === 'string' && item.title.trim() !== '';
    };

    const ICON_GLYPHS = {
        code: {
            viewBox: '0 0 640 512',
            path: 'M392.8 1.2c-17-4.9-34.7 5-39.6 22l-128 448c-4.9 17 5 34.7 22 39.6s34.7-5 39.6-22l128-448c4.9-17-5-34.7-22-39.6zm80.6 120.1c-12.5 12.5-12.5 32.8 0 45.3L562.7 256l-89.4 89.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l112-112c12.5-12.5 12.5-32.8 0-45.3l-112-112c-12.5-12.5-32.8-12.5-45.3 0zm-306.7 0c-12.5-12.5-32.8-12.5-45.3 0l-112 112c-12.5 12.5-12.5 32.8 0 45.3l112 112c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L77.3 256l89.4-89.4c12.5-12.5 12.5-32.8 0-45.3z',
        },
        hammer: {
            viewBox: '0 0 576 512',
            path: 'M224 128l-64-64 64-64c25-25 65.5-25 90.5 0l80 80c12.5 12.5 12.5 32.8 0 45.3l-11.3 11.3 36.7 36.7L431.2 162c12.5-12.5 32.8-12.5 45.3 0l56.6 56.6c12.5 12.5 12.5 32.8 0 45.3l-90.5 90.5c-12.5 12.5-32.8 12.5-45.3 0l-56.6-56.6c-12.5-12.5-12.5-32.8 0-45.3l11.3-11.3-36.7-36.7L277.3 242l9.4 9.4c9.4 9.4 9.4 24.6 0 33.9l-208 208c-18.7 18.7-49.1 18.7-67.9 0s-18.7-49.1 0-67.9l208-208c9.4-9.4 24.6-9.4 33.9 0l9.4 9.4 38-38-36.7-36.7L224 128z',
        },
        arrowRight: {
            viewBox: '0 0 448 512',
            path: 'M438.6 278.6c12.5-12.5 12.5-32.8 0-45.3l-160-160c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L338.8 224 32 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l306.7 0L233.4 393.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l160-160z',
        },
        chevronDown: {
            viewBox: '0 0 512 512',
            path: 'M233.4 406.6c12.5 12.5 32.8 12.5 45.3 0l192-192c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L256 338.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l192 192z',
        },
        github: {
            viewBox: '0 0 496 512',
            path: 'M165.9 397.4c0 2-2.3 3.6-5.2 3.6-3.3.3-5.6-1.3-5.6-3.6 0-2 2.3-3.6 5.2-3.6 3-.3 5.6 1.3 5.6 3.6zm-31.1-4.5c-.7 2 1.3 4.3 4.3 4.9 2.6 1 5.6 0 6.2-2s-1.3-4.3-4.3-5.2c-2.6-.7-5.5.3-6.2 2.3zm44.2-1.7c-2.9.7-4.9 2.6-4.6 4.9.3 2 2.9 3.3 5.9 2.6 2.9-.7 4.9-2.6 4.6-4.6-.3-1.9-3-3.2-5.9-2.9zM244.8 8C106.1 8 0 113.3 0 252c0 110.9 69.8 205.8 169.5 239.2 12.8 2.3 17.3-5.6 17.3-12.1 0-6.2-.3-40.4-.3-61.4 0 0-70 15-84.7-29.8 0 0-11.4-29.1-27.8-36.6 0 0-22.9-15.7 1.6-15.4 0 0 24.9 2 38.6 25.8 21.9 38.6 58.6 27.5 72.9 20.9 2.3-16 8.8-27.1 16-33.7-55.9-6.2-112.3-14.3-112.3-110.5 0-27.5 7.6-41.3 23.6-58.9-2.6-6.5-11.1-33.3 2.6-67.9 20.9-6.5 69 27 69 27 20-5.6 41.5-8.5 62.8-8.5s42.8 2.9 62.8 8.5c0 0 48.1-33.6 69-27 13.7 34.7 5.2 61.4 2.6 67.9 16 17.7 25.8 31.5 25.8 58.9 0 96.5-58.9 104.2-114.8 110.5 9.2 7.9 17 22.9 17 46.4 0 33.7-.3 75.4-.3 83.6 0 6.5 4.6 14.4 17.3 12.1C428.2 457.8 496 362.9 496 252 496 113.3 383.5 8 244.8 8zM97.2 352.9c-1.3 1-1 3.3.7 5.2 1.6 1.6 3.9 2.3 5.2 1 1.3-1 1-3.3-.7-5.2-1.6-1.6-3.9-2.3-5.2-1zm-10.8-8.1c-.7 1.3.3 2.9 2.3 3.9 1.6 1 3.6.7 4.3-.7.7-1.3-.3-2.9-2.3-3.9-2-.6-3.6-.3-4.3.7zm32.4 35.6c-1.6 1.3-1 4.3 1.3 6.2 2.3 2.3 5.2 2.6 6.5 1 1.3-1.3.7-4.3-1.3-6.2-2.2-2.3-5.2-2.6-6.5-1zm-11.4-14.7c-1.6 1-1.6 3.6 0 5.9 1.6 2.3 4.3 3.3 5.6 2.3 1.6-1.3 1.6-3.9 0-6.2-1.4-2.3-4-3.3-5.6-2z',
        },
    } as const;

    const FaIcon: React.FC<{ name: keyof typeof ICON_GLYPHS; className?: string }> = ({ name, className = '' }) => {
        const glyph = ICON_GLYPHS[name];
        return (
            <svg
                className={className ? `fa-svg ${className}` : 'fa-svg'}
                viewBox={glyph.viewBox}
                fill="currentColor"
                aria-hidden="true"
                focusable="false"
            >
                <path d={glyph.path} />
            </svg>
        );
    };

    const normalizeProjectAssets = (item: ProjectItem): ProjectItem => ({
        ...item,
        imageUrl: resolveAssetUrl(item.imageUrl),
    });

    const normalizeCertificateAssets = (item: CertificateItem): CertificateItem => ({
        ...item,
        imageUrl: resolveAssetUrl(item.imageUrl),
        fullImageUrl: resolveAssetUrl(item.fullImageUrl),
    });

    const COMPONENT_LABELS: Record<LocaleKey, ComponentLabels> = {
        id: {
            issued: 'Diberikan pada:',
            expires: 'Berlaku sampai:',
            techStack: 'Teknologi',
            loading: 'Memuat...',
            error: 'Terjadi kesalahan:',
            empty: 'Belum ada item yang dapat ditampilkan.',
            viewAll: 'Lihat Semua',
            readProject: 'Baca Studi Kasus',
            inDevelopment: 'Dalam pengembangan',
        },
        en: {
            issued: 'Issued on:',
            expires: 'Valid until:',
            techStack: 'Tech Stack',
            loading: 'Loading...',
            error: 'Something went wrong:',
            empty: 'Nothing to display yet.',
            viewAll: 'View All',
            readProject: 'Read Case Study',
            inDevelopment: 'In development',
        },
        ja: {
            issued: '発行日:',
            expires: '有効期限:',
            techStack: '技術スタック',
            loading: '読み込み中...',
            error: 'エラーが発生しました:',
            empty: '表示できる項目はまだありません。',
            viewAll: 'すべて表示',
            readProject: '事例を読む',
            inDevelopment: '開発中',
        },
        zh: {
            issued: '颁发于:',
            expires: '有效期至:',
            techStack: '技术栈',
            loading: '加载中...',
            error: '发生错误:',
            empty: '暂无可展示的内容。',
            viewAll: '查看全部',
            readProject: '阅读项目案例',
            inDevelopment: '开发中',
        },
    };

    const HISTORY_LABELS: Record<LocaleKey, HistoryLabels> = {
        id: {
            experience: 'Pengalaman',
            educationAndTraining: 'Pendidikan & Pelatihan',
            emptyExperience: 'Belum ada data pengalaman.',
            emptyEducationAndTraining: 'Belum ada data pendidikan dan pelatihan.',
            unavailable: 'Riwayat belum dapat ditampilkan.',
            present: 'Sekarang',
            gallery: 'Galeri Tentang Saya',
        },
        en: {
            experience: 'Experience',
            educationAndTraining: 'Education & Training',
            emptyExperience: 'No experience data yet.',
            emptyEducationAndTraining: 'No education or training data yet.',
            unavailable: 'History is currently unavailable.',
            present: 'Present',
            gallery: 'About Me gallery',
        },
        ja: {
            experience: '職歴',
            educationAndTraining: '学歴・職業訓練',
            emptyExperience: '職歴データはまだありません。',
            emptyEducationAndTraining: '学歴・職業訓練のデータはまだありません。',
            unavailable: '経歴を現在表示できません。',
            present: '現在',
            gallery: 'プロフィールギャラリー',
        },
        zh: {
            experience: '工作经历',
            educationAndTraining: '教育与培训',
            emptyExperience: '暂无工作经历数据。',
            emptyEducationAndTraining: '暂无教育或培训数据。',
            unavailable: '暂时无法显示个人经历。',
            present: '至今',
            gallery: '关于我图片集',
        },
    };

    const parseDate = (value?: string): number => {
        if (!value) return 0;
        const timestamp = Date.parse(value);
        if (!Number.isNaN(timestamp)) return timestamp;
        const parts = value.split(/[-/]/);
        if (parts.length === 3) {
            const [a, b, c] = parts;
            const normalized = `${c}-${b}-${a}`;
            const fallback = Date.parse(normalized);
            if (!Number.isNaN(fallback)) return fallback;
        }
        return 0;
    };

    const sortByNewest = <T,>(items: T[], getter: (item: T) => string | undefined) => {
        return [...items].sort((a, b) => parseDate(getter(b)) - parseDate(getter(a)));
    };

    const localeCode: Record<LocaleKey, string> = {
        id: 'id-ID',
        en: 'en-US',
        ja: 'ja-JP',
        zh: 'zh-CN',
    };

    const formatMonthYear = (value: string, locale: LocaleKey) => {
        if (/^\d{4}$/.test(value)) return value;

        const match = /^(\d{4})-(\d{2})$/.exec(value);
        if (!match) return value;

        const year = Number(match[1]);
        const month = Number(match[2]);
        if (month < 1 || month > 12) return value;

        return new Intl.DateTimeFormat(localeCode[locale], {
            month: 'short',
            year: 'numeric',
            timeZone: 'UTC',
        }).format(new Date(Date.UTC(year, month - 1, 1)));
    };

    /** Format an ISO YYYY-MM-DD certificate date for display, falling back to the raw string. */
    const formatCertificateDate = (value: string, locale: LocaleKey): string => {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
        if (!match) return value;

        const year = Number(match[1]);
        const month = Number(match[2]);
        const day = Number(match[3]);
        const date = new Date(Date.UTC(year, month - 1, day));
        if (
            date.getUTCFullYear() !== year ||
            date.getUTCMonth() !== month - 1 ||
            date.getUTCDate() !== day
        ) {
            return value;
        }

        return new Intl.DateTimeFormat(localeCode[locale], {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
        }).format(date);
    };

    const sortTimeline = (items: TimelineItem[]) => {
        const dateValue = (value: string) => parseDate(`${value.length === 4 ? `${value}-01` : value}-01`);
        return [...items].sort((a, b) => {
            const difference = dateValue(b.start) - dateValue(a.start);
            return difference !== 0 ? difference : a.title.localeCompare(b.title);
        });
    };

    const normalizeTimelineItems = (items: TimelineItem[] | undefined) => {
        if (!Array.isArray(items)) return [];
        return items.filter(
            (item) =>
                item &&
                typeof item.id === 'string' &&
                item.id.trim() !== '' &&
                typeof item.start === 'string' &&
                /^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/.test(item.start) &&
                typeof item.title === 'string' &&
                item.title.trim() !== '' &&
                typeof item.organization === 'string' &&
                item.organization.trim() !== '' &&
                typeof item.location === 'string' &&
                item.location.trim() !== '',
        );
    };

    const readJson = async <T,>(url: string, signal?: AbortSignal): Promise<T> => {
        const response = await fetch(url, { signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<T>;
    };

    const parsePositiveNumber = (value: string | undefined, fallback: number) => {
        const parsed = Number(value);
        if (!Number.isFinite(parsed) || parsed <= 0) {
            return fallback;
        }
        return parsed;
    };

    const FilterButton: React.FC<{ isActive: boolean; onClick: () => void; children: React.ReactNode }> = ({ isActive, onClick, children }) => (
        <button
            type="button"
            onClick={onClick}
            className={`filter-btn px-3 sm:px-4 py-2 text-sm font-semibold rounded-full shadow-sm transition-all duration-300 border-2 ${
                isActive
                    ? 'filter-btn-active bg-blue-600 text-white border-blue-600 shadow-md'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-blue-300 hover:text-blue-600 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600'
            }`}
            aria-pressed={isActive}
        >
            {children}
        </button>
    );

    const LoadingCardSkeleton: React.FC<{ aspectRatio: string; shellClassName?: string }> = ({
        aspectRatio,
        shellClassName = '',
    }) => (
        <div
            className={`card min-h-[420px] h-full overflow-hidden rounded-2xl shadow-lg bg-white/70 dark:bg-slate-800 animate-pulse motion-reduce:animate-none ${shellClassName}`}
            aria-hidden="true"
        >
            <div
                className="w-full bg-slate-200 dark:bg-slate-700"
                style={{ aspectRatio }}
            ></div>
            <div className="p-5 space-y-4">
                <div className="h-3 w-1/3 rounded-full bg-slate-200 dark:bg-slate-700"></div>
                <div className="h-5 w-4/5 rounded-full bg-slate-200 dark:bg-slate-700"></div>
                <div className="space-y-2">
                    <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-700"></div>
                    <div className="h-3 w-11/12 rounded-full bg-slate-200 dark:bg-slate-700"></div>
                    <div className="h-3 w-3/4 rounded-full bg-slate-200 dark:bg-slate-700"></div>
                </div>
            </div>
        </div>
    );

    const PortfolioGrid = <T,>({
        data,
        isLoading,
        error,
        labels,
        renderCard,
        loadingItemCount = 3,
        loadingAspectRatio = '16 / 9',
        loadingCardClassName = '',
    }: {
        data: T[];
        isLoading: boolean;
        error: string | null;
        labels: ComponentLabels;
        renderCard: (item: T, index: number) => React.ReactNode;
        loadingItemCount?: number;
        loadingAspectRatio?: string;
        loadingCardClassName?: string;
    }) => {
        if (isLoading) {
            const skeletonCount = Math.max(1, Math.floor(loadingItemCount));
            return (
                <>
                    <span className="sr-only" role="status">{labels.loading}</span>
                    {Array.from({ length: skeletonCount }, (_, index) => (
                        <LoadingCardSkeleton
                            key={`loading-card-${index}`}
                            aspectRatio={loadingAspectRatio}
                            shellClassName={loadingCardClassName}
                        />
                    ))}
                </>
            );
        }

        if (error) {
            return (
                <div className="col-span-full">
                    <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-2xl p-6 text-center text-red-600 dark:text-red-300">
                        <p className="font-semibold mb-1">{labels.error}</p>
                        <p className="text-sm">{error}</p>
                    </div>
                </div>
            );
        }

        if (data.length === 0) {
            return (
                <div className="col-span-full text-center text-gray-500 dark:text-gray-400 py-12">
                    {labels.empty}
                </div>
            );
        }

        return <>{data.map((item, index) => renderCard(item, index))}</>;
    };

    const ProjectCard: React.FC<{
        item: ProjectItem;
        labels: ComponentLabels;
        categoryLabels: Record<string, string>;
        href: string;
        animationIndex: number;
    }> = ({ item, labels, categoryLabels, href, animationIndex }) => {
        const [imageFailed, setImageFailed] = React.useState(false);
        const className =
            'card project-card h-full flex flex-col overflow-hidden rounded-2xl shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all duration-300 text-left bg-white/70 dark:bg-slate-800 card-appear';

        const imageBlock = (
            <div
                className="w-full overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
                style={{ aspectRatio: '16 / 9', maxHeight: '210px' }}
            >
                {!imageFailed && item.imageUrl ? (
                    <img
                        src={item.imageUrl}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-contain"
                        onError={() => setImageFailed(true)}
                    />
                ) : (
                    <div className="project-card__image-placeholder" role="img" aria-label={item.title}>
                        <FaIcon name="code" />
                        <span>{item.title}</span>
                    </div>
                )}
            </div>
        );

        const body = (
            <div className="p-5 flex flex-col flex-grow gap-2">
                <div className="flex items-center text-xs uppercase tracking-wide text-blue-700 dark:text-blue-300 font-semibold mb-2">
                    {item.category && (categoryLabels[item.category] || item.category)}
                </div>
                {item.status === 'in-development' && (
                    <span className="project-card__status">
                        <FaIcon name="hammer" />
                        {labels.inDevelopment}
                    </span>
                )}
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">{item.title}</h3>
                <p className="text-sm text-gray-700 dark:text-gray-300 flex-grow">{item.description}</p>
                {item.techStack && item.techStack.length > 0 && (
                    <div className="mt-2">
                        <p className="text-sm font-bold uppercase tracking-wide text-gray-900 dark:text-white mb-1">{labels.techStack}</p>
                        <p className="text-sm font-normal text-gray-700 dark:text-gray-300">{item.techStack.join(', ')}</p>
                    </div>
                )}
                <span className="project-card__link">
                    {labels.readProject}
                    <FaIcon name="arrowRight" />
                </span>
            </div>
        );

        return (
            <a
                href={href}
                role="listitem"
                className={className}
                style={{ '--card-index': animationIndex } as React.CSSProperties}
            >
                {imageBlock}
                {body}
            </a>
        );
    };

    const ProjectsApp: React.FC = () => {
        const container = document.getElementById('portfolio-react-root');
        if (!container) return null;

        const localeKey = usePortfolioLocale(container);
        const basePath = container.dataset.basePath || './';
        const mode = (container.dataset.mode || 'featured').toLowerCase();
        const highlightCount = Number(container.dataset.highlightCount || '3');
        const fullUrl = container.dataset.fullUrl || '';
        const showFiltersProjects = container.dataset.showFilters !== 'false';
        const batchSize = parsePositiveNumber(container.dataset.batchSize, 6);
        const gridColumns = container.dataset.gridColumns === '4' ? '4' : '3';
        const gridClass =
            gridColumns === '4'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6';

        const labels = COMPONENT_LABELS[localeKey];

        const [data, setData] = React.useState<ProjectItem[]>([]);
        const [filter, setFilter] = React.useState('*');
        const [isLoading, setIsLoading] = React.useState(true);
        const [error, setError] = React.useState<string | null>(null);
        const [visibleCount, setVisibleCount] = React.useState(() => (mode === 'featured' ? highlightCount : batchSize));
        const sentinelRef = React.useRef<HTMLDivElement | null>(null);
        const [categoryDefinitions, setCategoryDefinitions] = React.useState<CategoryDefinition[]>(() =>
            buildCategoryList(undefined, ALL_CATEGORY_LABEL[localeKey])
        );

        React.useEffect(() => {
            const abortController = new AbortController();
            const dataPath = `${basePath}assets/data/projects/projects-${localeKey}.json`;
            setIsLoading(true);
            setError(null);
            fetch(dataPath, { signal: abortController.signal })
                .then((response) => {
                    if (!response.ok) {
                        throw new Error(`Cannot load ${dataPath} (${response.status})`);
                    }
                    return response.json();
                })
                .then((json: ProjectItem[]) => {
                    if (!Array.isArray(json)) {
                        throw new Error('Format data proyek tidak valid.');
                    }
                    const displayable = json.filter(isDisplayableItem).map(normalizeProjectAssets);
                    setData(sortByNewest(displayable, (item) => item.dateAdded));
                })
                .catch((err) => {
                    if (err.name !== 'AbortError') {
                        setError(err.message);
                    }
                })
                .finally(() => setIsLoading(false));

            return () => abortController.abort();
        }, [basePath, localeKey]);

        React.useEffect(() => {
            const abortController = new AbortController();
            const path = `${basePath}assets/data/categories/projects/project-categories-${localeKey}.json`;
            const fallbackList = buildCategoryList(undefined, ALL_CATEGORY_LABEL[localeKey]);
            setCategoryDefinitions(fallbackList);
            fetch(path, { signal: abortController.signal })
                .then((response) => {
                    if (!response.ok) {
                        throw new Error('Cannot load categories');
                    }
                    return response.json();
                })
                .then((json: CategoryDefinition[]) => setCategoryDefinitions(buildCategoryList(json, ALL_CATEGORY_LABEL[localeKey])))
                .catch((error) => {
                    if (error.name !== 'AbortError') setCategoryDefinitions(fallbackList);
                });
            return () => abortController.abort();
        }, [basePath, localeKey]);

        const filteredData = React.useMemo(() => {
            if (filter === '*') return data;
            return data.filter((item) => item.category === filter);
        }, [data, filter]);

        const featuredData = React.useMemo(() => {
            if (mode !== 'featured') return filteredData;
            const onlyFeatured = filteredData.filter((item) => item.isFeatured);
            return onlyFeatured.length > 0 ? onlyFeatured : filteredData;
        }, [filteredData, mode]);

        const highlightLimit = Number.isNaN(highlightCount) ? 3 : Math.max(1, highlightCount);
        const baseData = React.useMemo(() => {
            return mode === 'featured' ? featuredData.slice(0, highlightLimit) : featuredData;
        }, [featuredData, highlightLimit, mode]);
        const visibleData = React.useMemo(() => baseData.slice(0, visibleCount), [baseData, visibleCount]);
        const hasMore = visibleCount < baseData.length;

        React.useEffect(() => {
            const initialVisible = mode === 'featured' ? baseData.length : Math.min(batchSize, Math.max(baseData.length, 0)) || 0;
            setVisibleCount(initialVisible);
        }, [mode, batchSize, baseData.length, filter]);

        React.useEffect(() => {
            if (!hasMore) return;

            if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
                setVisibleCount(baseData.length);
                return;
            }

            const sentinel = sentinelRef.current;
            if (!sentinel) return;

            const observer = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            setVisibleCount((prev) => Math.min(prev + batchSize, baseData.length));
                        }
                    });
                },
                { rootMargin: '200px' }
            );

            observer.observe(sentinel);
            return () => observer.disconnect();
        }, [hasMore, batchSize, baseData.length]);

        const categoryLabels = React.useMemo(() => {
            const map: Record<string, string> = {};
            categoryDefinitions.forEach((category) => {
                map[category.id] = category.label;
            });
            return map;
        }, [categoryDefinitions]);

        const availableCategories = React.useMemo(
            () =>
                projectCategoryApi.selectAvailableCategories(
                    categoryDefinitions,
                    data.map((item) => item.category),
                    ALL_CATEGORY_LABEL[localeKey],
                ),
            [categoryDefinitions, data, localeKey],
        );

        React.useEffect(() => {
            if (!availableCategories.some((category) => category.id === filter)) {
                setFilter('*');
            }
        }, [availableCategories, filter]);

        return (
            <div>
                {showFiltersProjects && (
                    <div className="flex flex-wrap justify-center gap-3 mb-10" role="group" aria-label="Project categories">
                        {availableCategories.map((category) => (
                            <FilterButton key={category.id} isActive={filter === category.id} onClick={() => setFilter(category.id)}>
                                {category.label}
                            </FilterButton>
                        ))}
                    </div>
                )}

                <div className={gridClass} role="list">
                    <PortfolioGrid
                        data={visibleData}
                        isLoading={isLoading}
                        error={error}
                        labels={labels}
                        loadingItemCount={mode === 'featured' ? highlightLimit : batchSize}
                        loadingAspectRatio="16 / 9"
                        renderCard={(item, index) => {
                            const detailUrl = new URL(`/projects/${encodeURIComponent(item.slug)}/`, window.location.origin);
                            detailUrl.searchParams.set('lang', localeKey);

                            return (
                                <ProjectCard
                                    key={`${item.title}-${index}`}
                                    item={item}
                                    labels={labels}
                                    categoryLabels={categoryLabels}
                                    href={`${detailUrl.pathname}${detailUrl.search}`}
                                    animationIndex={index}
                                />
                            );
                        }}
                    />
                </div>
                {hasMore && <div ref={sentinelRef} className="h-10 w-full" aria-hidden="true"></div>}

                {mode === 'featured' && fullUrl && (
                    <div className="text-center mt-10">
                        <a
                            href={fullUrl}
                            className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-blue-600 text-white font-semibold shadow-lg hover:bg-blue-700"
                        >
                            {labels.viewAll}
                            <FaIcon name="arrowRight" />
                        </a>
                    </div>
                )}

            </div>
        );
    };

    const CertificatesApp: React.FC = () => {
        const container = document.getElementById('certificates-react-root');
        if (!container) return null;

        const localeKey = usePortfolioLocale(container);
        const basePath = container.dataset.basePath || './';
        const mode = (container.dataset.mode || 'featured').toLowerCase();
        const highlightCount = Number(container.dataset.highlightCount || '3');
        const fullUrl = container.dataset.fullUrl || '';
        const batchSize = parsePositiveNumber(container.dataset.batchSize, 6);
        const gridColumns = container.dataset.gridColumns === '4' ? '4' : '3';
        const gridClass =
            gridColumns === '4'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6';

        const labels = COMPONENT_LABELS[localeKey];
        const showFiltersCertificates = container.dataset.showFilters !== 'false';

        const [data, setData] = React.useState<CertificateItem[]>([]);
        const [filter, setFilter] = React.useState('*');
        const [isLoading, setIsLoading] = React.useState(true);
        const [error, setError] = React.useState<string | null>(null);
        const [visibleCount, setVisibleCount] = React.useState(() => (mode === 'featured' ? highlightCount : batchSize));
        const sentinelRef = React.useRef<HTMLDivElement | null>(null);
        const [categoryDefinitions, setCategoryDefinitions] = React.useState<CategoryDefinition[]>(() =>
            buildCategoryList(undefined, ALL_CATEGORY_LABEL[localeKey])
        );

        React.useEffect(() => {
            const abortController = new AbortController();
            const dataPath = `${basePath}assets/data/certificates/certificates-${localeKey}.json`;
            setIsLoading(true);
            setError(null);
            fetch(dataPath, { signal: abortController.signal })
                .then((response) => {
                    if (!response.ok) {
                        throw new Error(`Cannot load ${dataPath} (${response.status})`);
                    }
                    return response.json();
                })
                .then((json: CertificateItem[]) => {
                    if (!Array.isArray(json)) {
                        throw new Error('Format data sertifikat tidak valid.');
                    }
                    const displayable = json.filter(isDisplayableItem).map(normalizeCertificateAssets);
                    setData(sortByNewest(displayable, (item) => item.tanggalTerbit));
                })
                .catch((err) => {
                    if (err.name !== 'AbortError') {
                        setError(err.message);
                    }
                })
                .finally(() => setIsLoading(false));

            return () => abortController.abort();
        }, [basePath, localeKey]);

        React.useEffect(() => {
            const abortController = new AbortController();
            const path = `${basePath}assets/data/categories/certificates/certificate-categories-${localeKey}.json`;
            const fallbackList = buildCategoryList(undefined, ALL_CATEGORY_LABEL[localeKey]);
            setCategoryDefinitions(fallbackList);
            fetch(path, { signal: abortController.signal })
                .then((response) => {
                    if (!response.ok) {
                        throw new Error('Cannot load categories');
                    }
                    return response.json();
                })
                .then((json: CategoryDefinition[]) => setCategoryDefinitions(buildCategoryList(json, ALL_CATEGORY_LABEL[localeKey])))
                .catch((error) => {
                    if (error.name !== 'AbortError') setCategoryDefinitions(fallbackList);
                });
            return () => abortController.abort();
        }, [basePath, localeKey]);

        const filteredData = React.useMemo(() => {
            if (filter === '*') return data;
            return data.filter((item) => item.category === filter);
        }, [data, filter]);

        const featuredData = React.useMemo(() => {
            if (mode !== 'featured') return filteredData;
            const onlyFeatured = filteredData.filter((item) => item.isFeatured);
            return onlyFeatured.length > 0 ? onlyFeatured : filteredData;
        }, [filteredData, mode]);

        const highlightLimit = Number.isNaN(highlightCount) ? 3 : Math.max(1, highlightCount);
        const baseData = React.useMemo(() => {
            return mode === 'featured' ? featuredData.slice(0, highlightLimit) : featuredData;
        }, [featuredData, highlightLimit, mode]);
        const visibleData = React.useMemo(() => baseData.slice(0, visibleCount), [baseData, visibleCount]);
        const hasMore = visibleCount < baseData.length;

        React.useEffect(() => {
            const initialVisible = mode === 'featured' ? baseData.length : Math.min(batchSize, Math.max(baseData.length, 0)) || 0;
            setVisibleCount(initialVisible);
        }, [mode, batchSize, baseData.length, filter]);

        React.useEffect(() => {
            if (!hasMore) return;

            if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
                setVisibleCount(baseData.length);
                return;
            }

            const sentinel = sentinelRef.current;
            if (!sentinel) return;

            const observer = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            setVisibleCount((prev) => Math.min(prev + batchSize, baseData.length));
                        }
                    });
                },
                { rootMargin: '200px' }
            );

            observer.observe(sentinel);
            return () => observer.disconnect();
        }, [hasMore, batchSize, baseData.length]);

        const availableCategories = React.useMemo(() => {
            const unique = new Set(data.map((item) => item.category).filter(Boolean) as string[]);
            const result: CategoryDefinition[] = [];
            const seen = new Set<string>();

            categoryDefinitions.forEach((category) => {
                if (category.id === '*' || unique.has(category.id)) {
                    result.push(category);
                    seen.add(category.id);
                }
            });

            unique.forEach((id) => {
                if (!id || seen.has(id)) return;
                result.push({ id, label: categoryDefinitions.find((cat) => cat.id === id)?.label || id });
                seen.add(id);
            });

            if (!seen.has('*')) {
                result.unshift({ id: '*', label: ALL_CATEGORY_LABEL[localeKey] });
            }

            return result;
        }, [categoryDefinitions, data, localeKey]);

        React.useEffect(() => {
            if (!availableCategories.some((category) => category.id === filter)) {
                setFilter('*');
            }
        }, [availableCategories, filter]);

        React.useEffect(() => {
            container.setAttribute('aria-busy', String(isLoading));
            return () => container.setAttribute('aria-busy', 'false');
        }, [container, isLoading]);

        const CertificateImage: React.FC<{ item: CertificateItem; priority?: boolean }> = ({ item, priority = false }) => {
            const [isPortrait, setIsPortrait] = React.useState(false);

            const handleLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
                const img = event.currentTarget;
                const isImagePortrait = img.naturalHeight > img.naturalWidth;
                setIsPortrait(isImagePortrait);
            };

            const containerStyle: React.CSSProperties = {
                position: 'relative',
                overflow: 'hidden',
                aspectRatio: '1414 / 1000',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
            };

            const portraitBgStyle: React.CSSProperties = isPortrait
                ? {
                      position: 'absolute',
                      inset: 0,
                      backgroundImage: `url(${item.imageUrl})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                      filter: 'blur(12px)',
                      transform: 'scale(1.1)',
                      opacity: 0.25,
                  }
                : {};

            const imgStyle: React.CSSProperties = isPortrait
                ? {
                      position: 'relative',
                      height: '100%',
                      width: 'auto',
                      maxWidth: '100%',
                      objectFit: 'contain',
                      display: 'block',
                  }
                : {
                      position: 'relative',
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: 'center',
                      display: 'block',
                  };

            return (
                <div className="w-full flex items-center justify-center bg-slate-100 dark:bg-slate-800" style={containerStyle}>
                    {isPortrait && <div style={portraitBgStyle} aria-hidden="true"></div>}
                    <img
                        src={item.imageUrl}
                        alt={item.title}
                        loading={priority ? 'eager' : 'lazy'}
                        fetchPriority={priority ? 'high' : 'auto'}
                        decoding="async"
                        width={1414}
                        height={1000}
                        style={imgStyle}
                        onLoad={handleLoad}
                    />
                </div>
            );
        };

        return (
            <div>
                {showFiltersCertificates && (
                    <div className="certificate-filter-bar flex flex-wrap justify-center content-start gap-2 sm:gap-3 mb-10" role="group" aria-label="Certificate categories">
                        {availableCategories.map((category) => (
                            <FilterButton key={category.id} isActive={filter === category.id} onClick={() => setFilter(category.id)}>
                                {category.label}
                            </FilterButton>
                        ))}
                    </div>
                )}

                <div className={`certificate-grid certificate-grid--${mode === 'full' ? 'full' : 'featured'} ${gridClass}`} role="list">
                    <PortfolioGrid
                        data={visibleData}
                        isLoading={isLoading}
                        error={error}
                        labels={labels}
                        loadingItemCount={mode === 'featured' ? highlightLimit : batchSize}
                        loadingAspectRatio="1414 / 1000"
                        loadingCardClassName="certificate-card-shell certificate-loading-card"
                        renderCard={(item, index) => {
                            const detailUrl = (item.link && item.link !== '#') ? item.link : item.fullImageUrl || item.imageUrl;
                            const Wrapper: React.ElementType = detailUrl ? 'a' : 'div';
                            const wrapperProps = detailUrl
                                ? { href: detailUrl, target: '_blank', rel: 'noopener noreferrer', role: 'listitem' }
                                : { role: 'listitem' };

                            return (
                                <Wrapper
                                    key={`${item.title}-${index}`}
                                    className="card certificate-card-shell flex flex-col overflow-hidden rounded-2xl shadow-lg hover:shadow-xl hover:-translate-y-1 transition-all duration-300 bg-white/70 dark:bg-slate-800 card-appear"
                                    style={{ '--card-index': index } as React.CSSProperties}
                                    {...wrapperProps}
                                >
                                    <CertificateImage item={item} priority={mode === 'full' && index === 0} />
                                    <div className="p-5 flex flex-col flex-grow gap-2">
                                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{item.title}</h3>
                                        <p className="text-sm text-gray-700 dark:text-gray-300 flex-grow">{item.description}</p>
                                        <div className="mt-4 text-sm text-gray-700 dark:text-gray-300 space-y-1">
                                            {item.tanggalTerbit && (
                                                <p>
                                                    <span className="font-semibold">{labels.issued}</span>{' '}
                                                    {formatCertificateDate(item.tanggalTerbit, localeKey)}
                                                </p>
                                            )}
                                            {item.tanggalKadaluarsa && (
                                                <p>
                                                    <span className="font-semibold">{labels.expires}</span>{' '}
                                                    {formatCertificateDate(item.tanggalKadaluarsa, localeKey)}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </Wrapper>
                            );
                        }}
                    />
                </div>
                {((isLoading && mode === 'full') || hasMore) && (
                    <div ref={sentinelRef} className="h-10 w-full" aria-hidden="true"></div>
                )}

                {mode === 'featured' && fullUrl && (
                    <div className="text-center mt-10">
                        <a
                            href={fullUrl}
                            className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-blue-600 text-white font-semibold shadow-lg hover:bg-blue-700"
                        >
                            {labels.viewAll}
                            <FaIcon name="arrowRight" />
                        </a>
                    </div>
                )}
            </div>
        );
    };

    const AboutGalleryApp: React.FC = () => {
        const container = document.getElementById('about-gallery-root');
        const locale = usePortfolioLocale(container);
        const basePath = container?.dataset.basePath || './';
        const labels = HISTORY_LABELS[locale];
        const [images, setImages] = React.useState<AboutImageItem[]>([]);

        React.useEffect(() => {
            const abortController = new AbortController();
            readJson<{ images?: AboutImageItem[] }>(`${basePath}assets/data/about/about-images.json`, abortController.signal)
                .then((result) => {
                    const validImages = Array.isArray(result.images)
                        ? result.images.filter((item) => item && typeof item.src === 'string' && item.src.trim())
                        : [];
                    setImages(validImages);
                })
                .catch((error) => {
                    if (error.name !== 'AbortError') console.error('Gagal memuat galeri Tentang Saya.', error);
                });

            return () => abortController.abort();
        }, [basePath]);

        if (images.length === 0) return null;

        return (
            <div className="grid grid-cols-2 gap-3 sm:gap-6 mt-8" aria-label={labels.gallery}>
                {images.map((image, index) => (
                    <figure key={`${image.src}-${index}`} className="min-w-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 shadow-md">
                        <div className="aspect-[4/3] overflow-hidden">
                            <img
                                src={`${basePath}${image.src.replace(/^\.\//, '')}`}
                                alt={image.alt || `${labels.gallery} ${index + 1}`}
                                loading="lazy"
                                className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                            />
                        </div>
                        {image.caption && <figcaption className="px-3 py-2 text-xs sm:text-sm text-left">{image.caption}</figcaption>}
                    </figure>
                ))}
            </div>
        );
    };

    const HistoryApp: React.FC = () => {
        const container = document.getElementById('history-react-root');
        const locale = usePortfolioLocale(container);
        const basePath = container?.dataset.basePath || './';
        const labels = HISTORY_LABELS[locale];
        const [activeTab, setActiveTab] = React.useState<'experience' | 'educationAndTraining'>('experience');
        const [openItemId, setOpenItemId] = React.useState<string | null>(null);
        const [data, setData] = React.useState<HistoryData>({ experience: [], educationAndTraining: [] });
        const [isLoading, setIsLoading] = React.useState(true);
        const [hasError, setHasError] = React.useState(false);

        React.useEffect(() => {
            const abortController = new AbortController();
            setIsLoading(true);
            setOpenItemId(null);

            Promise.all([
                readJson<TimelineItem[]>(
                    `${basePath}assets/data/history/experience/experience-${locale}.json`,
                    abortController.signal,
                ),
                readJson<TimelineItem[]>(
                    `${basePath}assets/data/history/education-and-training/education-and-training-${locale}.json`,
                    abortController.signal,
                ),
            ])
                .then(([experience, educationAndTraining]) => {
                    setData({
                        experience: normalizeTimelineItems(experience),
                        educationAndTraining: normalizeTimelineItems(educationAndTraining),
                    });
                    setHasError(false);
                })
                .catch((error) => {
                    if (error.name === 'AbortError') return;
                    console.error('Gagal memuat data riwayat.', error);
                    setHasError(true);
                })
                .finally(() => {
                    if (!abortController.signal.aborted) setIsLoading(false);
                });

            return () => abortController.abort();
        }, [basePath, locale]);

        React.useEffect(() => {
            setOpenItemId(null);
        }, [activeTab]);

        const items = React.useMemo(() => sortTimeline(data[activeTab]), [activeTab, data]);
        const groupedItems = React.useMemo(() => {
            const groups = new Map<string, TimelineItem[]>();
            items.forEach((item) => {
                const year = item.start.slice(0, 4);
                groups.set(year, [...(groups.get(year) || []), item]);
            });
            return [...groups.entries()].map(([year, yearItems]) => ({ year, items: yearItems }));
        }, [items]);
        const panelId = `history-${activeTab}-panel`;

        return (
            <div className="card w-full overflow-hidden rounded-2xl p-5 sm:p-8 shadow-xl">
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="tablist" aria-label="History">
                    {(['experience', 'educationAndTraining'] as const).map((tab) => {
                        const isActive = activeTab === tab;
                        return (
                            <button
                                key={tab}
                                id={`history-${tab}-tab`}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                aria-controls={`history-${tab}-panel`}
                                onClick={() => setActiveTab(tab)}
                                className={`rounded-lg px-3 py-3 text-sm sm:text-base font-semibold transition-colors ${
                                    isActive
                                        ? 'bg-blue-600 text-white shadow-md'
                                        : 'bg-transparent text-slate-700 hover:bg-white/70 dark:text-slate-200 dark:hover:bg-slate-700'
                                }`}
                            >
                                <span style={isActive ? { color: '#ffffff' } : undefined}>{labels[tab]}</span>
                            </button>
                        );
                    })}
                </div>

                <div
                    id={panelId}
                    role="tabpanel"
                    aria-labelledby={`history-${activeTab}-tab`}
                    className="mt-5 sm:mt-8"
                >
                    {isLoading && <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">&hellip;</p>}
                    {!isLoading && hasError && (
                        <p className="rounded-xl bg-slate-100 px-4 py-8 text-center text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {labels.unavailable}
                        </p>
                    )}
                    {!isLoading && !hasError && items.length === 0 && (
                        <p className="rounded-xl bg-slate-100 px-4 py-8 text-center text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {activeTab === 'experience' ? labels.emptyExperience : labels.emptyEducationAndTraining}
                        </p>
                    )}
                    {!isLoading && !hasError && items.length > 0 && (
                        <div className="history-timeline">
                            {groupedItems.map((group) => (
                                <section
                                    key={group.year}
                                    className="history-year-group"
                                    aria-labelledby={`history-year-${activeTab}-${group.year}`}
                                >
                                    <h3 id={`history-year-${activeTab}-${group.year}`} className="history-year-heading">
                                        {group.year}
                                    </h3>
                                    <div className="history-year-items">
                                        {group.items.map((item) => {
                                            const isOpen = openItemId === item.id;
                                            const detailId = `history-detail-${activeTab}-${item.id}`;
                                            const hasDetails = Boolean(
                                                item.description || item.highlights?.length || item.links?.length,
                                            );

                                            return (
                                                <article key={item.id} className="history-entry">
                                                    <span className="history-entry-dot" aria-hidden="true"></span>
                                                    <button
                                                        type="button"
                                                        className="history-entry-summary"
                                                        aria-expanded={hasDetails ? isOpen : undefined}
                                                        aria-controls={hasDetails ? detailId : undefined}
                                                        disabled={!hasDetails}
                                                        onClick={() => hasDetails && setOpenItemId(isOpen ? null : item.id)}
                                                    >
                                                        <span className="history-entry-date">
                                                            {formatMonthYear(item.start, locale)} &ndash;{' '}
                                                            {item.end ? formatMonthYear(item.end, locale) : labels.present}
                                                        </span>
                                                        <span className="history-entry-main">
                                                            <span className="history-entry-copy">
                                                                <span className="history-entry-title">{item.title}</span>
                                                                <span className="history-entry-organization">{item.organization}</span>
                                                                <span className="history-entry-location">{item.location}</span>
                                                            </span>
                                                            {hasDetails && (
                                                                <FaIcon
                                                                    name="chevronDown"
                                                                    className={`history-entry-chevron ${isOpen ? 'is-open' : ''}`}
                                                                />
                                                            )}
                                                        </span>
                                                    </button>
                                                    {hasDetails && (
                                                        <div id={detailId} className="history-entry-details" hidden={!isOpen}>
                                                            {item.description && <p>{item.description}</p>}
                                                            {item.highlights && item.highlights.length > 0 && (
                                                                <ul>
                                                                    {item.highlights.map((highlight, index) => (
                                                                        <li key={`${item.id}-highlight-${index}`}>{highlight}</li>
                                                                    ))}
                                                                </ul>
                                                            )}
                                                            {item.links && item.links.length > 0 && (
                                                                <div className="history-entry-links">
                                                                    {item.links.map((link) => (
                                                                        <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">
                                                                            <FaIcon name="github" />
                                                                            <span>{link.label}</span>
                                                                        </a>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </article>
                                            );
                                        })}
                                    </div>
                                </section>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const SkillsApp: React.FC = () => {
        const container = document.getElementById('skills-react-root');
        const locale = usePortfolioLocale(container);
        const basePath = container?.dataset.basePath || './';
        const [groups, setGroups] = React.useState<SkillGroupDefinition[]>([]);
        const [hasError, setHasError] = React.useState(false);
        const [isWide, setIsWide] = React.useState(() => window.matchMedia('(min-width: 768px)').matches);
        const [openGroups, setOpenGroups] = React.useState<Set<string>>(new Set());
        const [activeGroupId, setActiveGroupId] = React.useState<string | null>(null);

        const catalogText = React.useCallback((path: string, fallback: string) => {
            const catalog = (window as PortfolioRuntimeWindow).PortfolioUi?.getCatalog();
            const value = path.split('.').reduce<unknown>((node, key) => {
                if (!node || typeof node !== 'object') return undefined;
                return (node as Record<string, unknown>)[key];
            }, catalog);
            return typeof value === 'string' && value.trim() ? value : fallback;
        }, [locale]);

        React.useEffect(() => {
            const abortController = new AbortController();
            readJson<SkillsData>(`${basePath}assets/data/skills/skills.json`, abortController.signal)
                .then((data) => {
                    const validGroups = Array.isArray(data?.groups)
                        ? data.groups.filter(
                              (group) =>
                                  group &&
                                  typeof group.id === 'string' &&
                                  typeof group.headingKey === 'string' &&
                                  Array.isArray(group.skills),
                          )
                        : [];
                    setGroups(validGroups);
                    setHasError(validGroups.length === 0);
                })
                .catch((error) => {
                    if (error.name === 'AbortError') return;
                    console.error('Gagal memuat data keahlian.', error);
                    setHasError(true);
                });

            return () => abortController.abort();
        }, [basePath]);

        React.useEffect(() => {
            const mediaQuery = window.matchMedia('(min-width: 768px)');
            const handleChange = (event: MediaQueryListEvent) => setIsWide(event.matches);
            setIsWide(mediaQuery.matches);
            mediaQuery.addEventListener('change', handleChange);
            return () => mediaQuery.removeEventListener('change', handleChange);
        }, []);

        React.useEffect(() => {
            setActiveGroupId((current) =>
                current && groups.some((group) => group.id === current) ? current : groups[0]?.id ?? null,
            );
            setOpenGroups(new Set());
        }, [groups, isWide]);

        const toggleMobileGroup = (groupId: string) => {
            setOpenGroups((current) => {
                const isOpen = current.has(groupId);
                return isOpen ? new Set() : new Set([groupId]);
            });
        };

        if (hasError) {
            return (
                <p className="skills-unavailable">
                    {catalogText('pages.home.skills.accordion.controls.unavailable', 'Keahlian belum dapat ditampilkan.')}
                </p>
            );
        }

        if (groups.length === 0) {
            return <div className="skills-loading" aria-busy="true" aria-live="polite"></div>;
        }

        const getGroupHeading = (group: SkillGroupDefinition) =>
            catalogText(`pages.home.skills.accordion.groups.${group.headingKey}`, group.headingKey);

        const renderSkillList = (group: SkillGroupDefinition) => (
            <ul className="skill-list">
                {group.skills.map((skill) => {
                    const label = skill.labelKey
                        ? catalogText(`pages.home.skills.accordion.items.${skill.labelKey}`, skill.label)
                        : skill.label;
                    const status = skill.status
                        ? catalogText(`pages.home.skills.accordion.statuses.${skill.status}`, skill.status)
                        : null;

                    return (
                        <li key={skill.id} className="skill-item">
                            <svg
                                className={`skill-icon ${skill.darkInvert ? 'skill-icon-dark-invert' : ''}`}
                                aria-hidden="true"
                                focusable="false"
                            >
                                <use href={`${basePath}assets/icons/skills.svg#${skill.icon}`}></use>
                            </svg>
                            <span className="skill-item-copy">
                                <span className="skill-item-name">{label}</span>
                                {status && <span className={`skill-status skill-status-${skill.status}`}>{status}</span>}
                            </span>
                        </li>
                    );
                })}
            </ul>
        );

        const activeGroup = groups.find((group) => group.id === activeGroupId) ?? groups[0];
        const activeHeading = getGroupHeading(activeGroup);
        const sectionLabel = [
            catalogText('pages.home.skills.heading.lead', ''),
            catalogText('pages.home.skills.heading.highlight', ''),
        ].filter(Boolean).join(' ') || 'Keahlian Teknis';
        const handleCategoryKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
            const lastIndex = groups.length - 1;
            let nextIndex: number | null = null;

            if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % groups.length;
            if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (currentIndex - 1 + groups.length) % groups.length;
            if (event.key === 'Home') nextIndex = 0;
            if (event.key === 'End') nextIndex = lastIndex;
            if (nextIndex === null) return;

            event.preventDefault();
            const nextGroup = groups[nextIndex];
            setActiveGroupId(nextGroup.id);
            window.requestAnimationFrame(() => document.getElementById(`skills-tab-${nextGroup.id}`)?.focus());
        };

        return (
            <>
                <div className="skills-desktop-layout">
                    <div className="skills-category-grid" role="tablist" aria-label={sectionLabel}>
                        {groups.map((group, index) => {
                            const isActive = group.id === activeGroup.id;
                            const heading = getGroupHeading(group);
                            const buttonId = `skills-tab-${group.id}`;
                            const panelId = 'skills-desktop-panel';
                            const representativeIcon = group.skills[0]?.icon;

                            return (
                                <button
                                    key={group.id}
                                    id={buttonId}
                                    type="button"
                                    role="tab"
                                    className={`card skill-category-button ${isActive ? 'is-active' : ''}`}
                                    aria-selected={isActive}
                                    aria-controls={panelId}
                                    tabIndex={isActive ? 0 : -1}
                                    onClick={() => setActiveGroupId(group.id)}
                                    onKeyDown={(event) => handleCategoryKeyDown(event, index)}
                                >
                                    {representativeIcon && (
                                        <svg className="skill-category-icon" aria-hidden="true" focusable="false">
                                            <use href={`${basePath}assets/icons/skills.svg#${representativeIcon}`}></use>
                                        </svg>
                                    )}
                                    <span>{heading}</span>
                                    <span className="skill-category-indicator" aria-hidden="true"></span>
                                </button>
                            );
                        })}
                    </div>

                    <section
                        key={activeGroup.id}
                        id="skills-desktop-panel"
                        className="card skills-desktop-panel"
                        role="tabpanel"
                        aria-labelledby={`skills-tab-${activeGroup.id}`}
                        tabIndex={0}
                    >
                        <h3 className="skills-desktop-panel-heading">{activeHeading}</h3>
                        {renderSkillList(activeGroup)}
                    </section>
                </div>

                <div className="skills-mobile-accordion">
                    {groups.map((group) => {
                    const isOpen = openGroups.has(group.id);
                    const heading = getGroupHeading(group);
                    const panelId = `skills-panel-${group.id}`;
                    const buttonId = `skills-button-${group.id}`;
                    const controlText = catalogText(
                        `pages.home.skills.accordion.controls.${isOpen ? 'collapse' : 'expand'}`,
                        isOpen ? 'Tutup kategori' : 'Buka kategori',
                    );

                    return (
                        <article key={group.id} className={`card skill-card ${isOpen ? 'is-open' : ''}`}>
                            <h3 className="skill-card-heading">
                                <button
                                    id={buttonId}
                                    type="button"
                                    className="skill-card-toggle"
                                    aria-expanded={isOpen}
                                    aria-controls={panelId}
                                    aria-label={`${controlText}: ${heading}`}
                                    onClick={() => toggleMobileGroup(group.id)}
                                >
                                    <span>{heading}</span>
                                    <FaIcon name="chevronDown" className="skill-card-chevron" />
                                </button>
                            </h3>
                            <div
                                id={panelId}
                                className="skill-card-panel"
                                role="region"
                                aria-labelledby={buttonId}
                                hidden={!isOpen}
                            >
                                {renderSkillList(group)}
                            </div>
                        </article>
                    );
                    })}
                </div>
            </>
        );
    };

    const initializeApp = () => {
        const aboutGalleryContainer = document.getElementById('about-gallery-root');
        if (aboutGalleryContainer) {
            const root = ReactDOMClient.createRoot(aboutGalleryContainer);
            root.render(React.createElement(AboutGalleryApp));
        }

        const historyContainer = document.getElementById('history-react-root');
        if (historyContainer) {
            const root = ReactDOMClient.createRoot(historyContainer);
            root.render(React.createElement(HistoryApp));
        }

        const skillsContainer = document.getElementById('skills-react-root');
        if (skillsContainer) {
            const root = ReactDOMClient.createRoot(skillsContainer);
            root.render(React.createElement(SkillsApp));
        }

        const projectContainer = document.getElementById('portfolio-react-root');
        if (projectContainer) {
            const root = ReactDOMClient.createRoot(projectContainer);
            root.render(React.createElement(ProjectsApp));
        }

        const certificateContainer = document.getElementById('certificates-react-root');
        if (certificateContainer) {
            const root = ReactDOMClient.createRoot(certificateContainer);
            root.render(React.createElement(CertificatesApp));
        }
    };

    const startApp = () => {
        const ready = (window as PortfolioRuntimeWindow).PortfolioUiReady;
        if (ready) {
            void ready.finally(initializeApp);
            return;
        }
        initializeApp();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startApp);
    } else {
        startApp();
    }
})();
