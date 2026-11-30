// src/components/activities/wizards/FourCornersSetupModal.jsx
import React, { useState, useMemo, useEffect } from 'react';
import { 
    X, FileText, Zap, Loader2, Search, Layers, Play, HelpCircle
} from 'lucide-react';
import { useLibrary } from '../../../hooks/useLibrary';
import { generateDistractors, normalizeQuestionOptions } from '../../../lib/distractorGenerator';
import { extractDecodedAnswer } from '../../live/core/liveAnswerUtils';
import SpotlightTour from '../../shared/SpotlightTour';

export default function FourCornersSetupModal({
    isOpen,
    onClose,
    onLaunch,
    sourcePacket = [],
    profile = null,
    lang = 'sv'
}) {
    const userRole = String(profile?.role || '').toLowerCase();
    const isTeacher = userRole === 'teacher' || userRole === 'super_admin';

    // Interactive Spotlight Tour State
    const storageKey = 'has_seen_four_corners_setup_guide';
    const [isTourOpen, setIsTourOpen] = useState(false);

    useEffect(() => {
        if (isOpen && !localStorage.getItem(storageKey)) {
            const timer = setTimeout(() => setIsTourOpen(true), 350);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    const handleCloseTour = () => {
        localStorage.setItem(storageKey, 'true');
        setIsTourOpen(false);
    };

    const t = {
        sv: {
            title: "Konfigurera 4 Hörn",
            start_mode_label: "1. Välj startmetod",
            mode_library: "Välj från Bibliotek",
            mode_library_sub: "Importera uppgifter från ett sparat arbetsblad eller board",
            mode_quick: "Snabbstart (Tom Omgång)",
            mode_quick_sub: "Öppna direkt och välj/skapa frågor inne i aktiviteten",
            search_placeholder: "Sök bland dina sparade material...",
            no_sheets_found: "Inga sparade arbetsblad eller boards hittades.",
            selected_sheet: "Valt material:",
            questions_count: "uppgifter",
            strat_label: "Strategi för frågor",
            strat_exact: "Behåll exakta uppgifter",
            strat_exact_sub: "Använder talen och figurerna direkt från materialet",
            strat_reroll: "Slumpa nya från samma område",
            strat_reroll_sub: "Hämtar samma matematiska teman med nya siffror",
            rounds_label: "2. Antal Omgångar",
            custom: "Eget:",
            pcs: "st",
            time_label: "Svarstid per fråga (Standard)",
            no_timer: "Ingen timer (Läraren styr)",
            seconds: "sekunder",
            score_label: "Poängsystem",
            score_formative: "Formativt (Inga poäng)",
            score_solo: "Solo-poäng till varje elev",
            cancel: "Avbryt",
            start: "Öppna Omgång",
            preparing: "Förbereder frågor...",
            current_active_material: "Aktivt Material (Nuvarande)",
            current_resource: "Nuvarande material",
            loading_files: "Laddar dina filer...",
            guide_tooltip: "Instruktioner & Guide"
        },
        en: {
            title: "Configure 4 Corners",
            start_mode_label: "1. Select Starting Mode",
            mode_library: "Pick from Library",
            mode_library_sub: "Import questions from a saved worksheet or board",
            mode_quick: "Quickstart (Blank Round)",
            mode_quick_sub: "Launch directly and summon/create questions in-engine",
            search_placeholder: "Search your saved resources...",
            no_sheets_found: "No saved worksheets or boards found.",
            selected_sheet: "Selected resource:",
            questions_count: "questions",
            strat_label: "Question Strategy",
            strat_exact: "Keep Exact Questions",
            strat_exact_sub: "Uses the numbers and visuals directly from the material",
            strat_reroll: "Shuffle New from Same Topics",
            strat_reroll_sub: "Uses the same mathematical skills with fresh numbers",
            rounds_label: "2. Number of Rounds",
            custom: "Custom:",
            pcs: "rounds",
            time_label: "Time Limit (Default)",
            no_timer: "No timer (Teacher controlled)",
            seconds: "seconds",
            score_label: "Scoring System",
            score_formative: "Formative (No scores)",
            score_solo: "Solo points to each student",
            cancel: "Cancel",
            start: "Open Activity",
            preparing: "Preparing questions...",
            current_active_material: "Active Resource (Current)",
            current_resource: "Current resource",
            loading_files: "Loading your files...",
            guide_tooltip: "Instructions & Guide"
        }
    }[lang] || {};

    const hasSourcePacket = Array.isArray(sourcePacket) && sourcePacket.length > 0;
    const { savedSheets, isLoading: isLoadingLibrary } = useLibrary(profile, lang);

    const [startMode, setStartMode] = useState(hasSourcePacket ? 'library' : 'quick');
    const [selectedSheetId, setSelectedSheetId] = useState(hasSourcePacket ? 'active_source_packet' : null);
    const [searchTerm, setSearchTerm] = useState('');
    
    const [loadedSheet, setLoadedSheet] = useState(hasSourcePacket ? {
        id: 'active_source_packet',
        title: t.current_active_material,
        questions: sourcePacket
    } : null);

    const [importStrategy, setImportStrategy] = useState('exact');
    const [questionCount, setQuestionCount] = useState(hasSourcePacket ? sourcePacket.length : 8);
    const [timerSeconds, setTimerSeconds] = useState(30);
    const [scoringMode, setScoringMode] = useState('solo');
    const [isGenerating, setIsGenerating] = useState(false);

    const fourCornersTourSteps = useMemo(() => [
        {
            selector: '[data-tour="4c-start-mode"]',
            title: {
                sv: '1. Välj källa för dina frågor',
                en: '1. Choose Your Question Source'
            },
            description: {
                sv: 'Importera uppgifter direkt från ett sparat arbetsblad eller presentation (där 4 svarsalternativ skapas automatiskt), eller välj Snabbstart för att skapa egna frågor under spelets gång.',
                en: 'Import questions from a saved worksheet or board (4 answer corners are generated automatically), or pick Quickstart to summon/create prompts live.'
            }
        },
        {
            selector: '[data-tour="4c-rounds"]',
            title: {
                sv: '2. Ställ in antal omgångar',
                en: '2. Set Number of Rounds'
            },
            description: {
                sv: 'Välj hur många frågor eller rundor som ska ingå i omgången (5–25 st).',
                en: 'Choose how many questions or rounds to include in the session (5–25 rounds).'
            }
        },
        {
            selector: '[data-tour="4c-timer-scoring"]',
            title: {
                sv: '3. Svarstid & poängsystem',
                en: '3. Time Limit & Scoring Mode'
            },
            description: {
                sv: 'Bestäm om eleverna har en nedräkning per fråga eller om du styr tempot själv, samt om ni kör formativt utan poäng eller samlar solo-poäng.',
                en: 'Decide whether students have a per-question countdown or teacher-paced control, and choose formative (no scores) or solo points.'
            }
        },
        {
            selector: '[data-tour="4c-launch"]',
            title: {
                sv: '4. Öppna och granska omgången',
                en: '4. Open & Curate Your Round'
            },
            description: {
                sv: 'Klicka på "Öppna Omgång" för att förhandsgranska alla 4 hörn-alternativen, justera svarsalternativ och bjuda in eleverna!',
                en: 'Click "Open Activity" to review all 4 corner choices, tweak options, and invite your students!'
            }
        }
    ], []);

    const extractSheetQuestions = (sheet) => {
        if (!sheet) return [];
        if (sheet.type === 'board') return sheet.packet?.livePacket || [];
        if (Array.isArray(sheet.packet)) return sheet.packet;
        return sheet.packet?.questions || [];
    };

    const buildCornerItemFromRaw = (raw, idx, sourceTag = 'worksheet_exact', overrideTopicId = null, overrideVariationKey = null) => {
        const rd = raw.renderData || raw.resolvedData?.renderData || raw.data?.renderData || raw || {};
        const resolved = raw.resolvedData || raw;
        const isWp = Boolean(
            raw.wordProblem ||
            resolved.wordProblem ||
            rd.isWordProblemApplied ||
            resolved.metadata?.isWordProblemApplied
        );
        const answer =
            extractDecodedAnswer(resolved) ||
            extractDecodedAnswer(rd) ||
            extractDecodedAnswer(raw) ||
            raw.answer ||
            rd.answer ||
            '';
        const rawExistingOptions = rd.options || raw.options || resolved.options;

        const options = (Array.isArray(rawExistingOptions) && rawExistingOptions.length === 4)
            ? normalizeQuestionOptions(rawExistingOptions, answer)
            : generateDistractors({
                correctAnswer: answer,
                topicId: overrideTopicId || raw.topicId || resolved.topicId || rd.topicId || '',
                renderData: { ...rd, options: null },
                resolvedData: resolved,
                raw
            });

        const correctOpt = options.find(o => o.isCorrect || String(o.label) === String(answer));
        const correctCornerId = correctOpt ? correctOpt.id : 'A';
        const topicId = overrideTopicId || raw.topicId || resolved.topicId || rd.topicId || raw.topic_ids?.[0] || 'custom';

        return {
            id: crypto.randomUUID(),
            roundIndex: idx,
            name: raw.name || `${lang === 'sv' ? 'Runda' : 'Round'} ${idx + 1}`,
            topicId,
            variationKey: overrideVariationKey || raw.variationKey || resolved.variationKey || null,
            source: sourceTag,
            wordProblem: isWp,
            showText: raw.showText !== false,
            showLatex: raw.showLatex !== undefined ? raw.showLatex : !isWp,
            showVisual: raw.showVisual !== false,
            renderData: {
                ...rd,
                options,
                answer: correctCornerId,
                rawAnswerValue: answer,
                isWordProblemApplied: isWp
            },
            responseSpec: { type: 'single_choice', answer: correctCornerId, options }
        };
    };

    const fetchFreshSeededRound = async (seed, idx, sourceTag = 'generator_reroll') => {
        const topicId = seed.topicId || 'basic_arithmetic';
        const params = new URLSearchParams({ topic: topicId, lang });
        if (seed.variationKey) params.set('variation', seed.variationKey);
        if (seed.wordProblem) params.set('wordProblem', 'true');

        const res = await fetch(`/api/question?${params.toString()}`);
        if (!res.ok) return null;
        const data = await res.json();
        return buildCornerItemFromRaw(data, idx, sourceTag, topicId, seed.variationKey || data.variationKey || null);
    };

    const eligibleSheets = useMemo(() => {
        return (savedSheets || []).filter(sheet => {
            const matchesSearch = (sheet.title || '').toLowerCase().includes(searchTerm.toLowerCase());
            return matchesSearch;
        });
    }, [savedSheets, searchTerm]);

    if (!isOpen) return null;

    const handleSelectSheetItem = (sheet) => {
        const questions = sheet.type === 'board'
            ? (sheet.packet?.livePacket || [])
            : Array.isArray(sheet.packet)
                ? sheet.packet
                : (sheet.packet?.questions || []);

        setSelectedSheetId(sheet.id);
        setLoadedSheet({
            id: sheet.id,
            title: sheet.title,
            questions: questions
        });
        setQuestionCount(questions.length > 0 ? questions.length : 8);
    };

    const handleLaunch = async () => {
        setIsGenerating(true);
        try {
            let preparedQuestions = [];
            let suggestedTitle = null;
            let existingActivitySheetId = null;

            if (startMode === 'library' && loadedSheet?.questions?.length > 0) {
                const rawList = loadedSheet.questions;
                suggestedTitle = loadedSheet.title || null;
                if (loadedSheet.type === 'activity_four_corners' && loadedSheet.id !== 'active_source_packet') {
                    existingActivitySheetId = loadedSheet.id;
                }

                const seeds = rawList.map(q => {
                    const resolved = q.resolvedData || q;
                    const rd = q.renderData || resolved.renderData || {};
                    const rawTopic = q.topicId || resolved.topicId || rd.topicId || q.topic_ids?.[0] || null;
                    const cleanTopic = rawTopic && rawTopic !== 'imported' && rawTopic !== 'custom' ? rawTopic : null;
                    return {
                        topicId: cleanTopic,
                        variationKey: q.variationKey || resolved.variationKey || null,
                        wordProblem: Boolean(q.wordProblem || resolved.wordProblem || rd.isWordProblemApplied),
                        fallbackRaw: q
                    };
                });

                if (importStrategy === 'exact') {
                    const exactSlice = rawList.slice(0, questionCount);
                    const exactRounds = exactSlice.map((raw, idx) =>
                        buildCornerItemFromRaw(raw, idx, 'worksheet_exact')
                    );

                    const remaining = questionCount - exactRounds.length;
                    if (remaining > 0) {
                        const extraPromises = Array.from({ length: remaining }).map((_, i) => {
                            const seed = seeds[i % seeds.length];
                            if (!seed.topicId) {
                                return Promise.resolve(buildCornerItemFromRaw(seed.fallbackRaw, exactRounds.length + i, 'worksheet_exact_repeat'));
                            }
                            return fetchFreshSeededRound(seed, exactRounds.length + i, 'generator_topup');
                        });
                        const extras = (await Promise.all(extraPromises)).filter(Boolean);
                        preparedQuestions = [...exactRounds, ...extras];
                    } else {
                        preparedQuestions = exactRounds;
                    }
                } else if (importStrategy === 'reroll_domain') {
                    const rerollPromises = Array.from({ length: questionCount }).map((_, idx) => {
                        const seed = seeds[idx % seeds.length];
                        if (!seed.topicId) {
                            return Promise.resolve(buildCornerItemFromRaw(seed.fallbackRaw, idx, 'custom_fallback'));
                        }
                        return fetchFreshSeededRound(seed, idx, 'generator_reroll');
                    });
                    preparedQuestions = (await Promise.all(rerollPromises)).filter(Boolean);
                }
            }

            onLaunch({
                title: suggestedTitle,
                sheetId: existingActivitySheetId,
                initialQuestions: preparedQuestions,
                initialViewMode: 'curate',
                settings: {
                    deliveryMode: 'physical',
                    timerSeconds,
                    scoringMode,
                    questionCount
                }
            });
            onClose();
        } catch (err) {
            console.error("[FourCornersSetupModal] Error launching:", err);
        } finally {
            setIsGenerating(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[550] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-in fade-in select-none">
            <div 
                className="w-full max-w-xl rounded-[2.5rem] shadow-2xl border overflow-hidden flex flex-col max-h-[90vh] transition-colors"
                style={{
                    backgroundColor: 'var(--bg-card)',
                    borderColor: 'var(--border-main)',
                    color: 'var(--text-main)'
                }}
            >
                {/* Header */}
                <header 
                    className="px-6 py-4 border-b flex items-center justify-between shrink-0"
                    style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-main)'
                    }}
                >
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-xs shadow-sm">
                            4H
                        </div>
                        <h2 className="text-base font-black tracking-tight text-inherit">{t.title}</h2>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setIsTourOpen(true)}
                            className="p-2 rounded-xl border transition-colors cursor-pointer hover:border-indigo-500"
                            style={{
                                backgroundColor: 'var(--bg-card)',
                                borderColor: 'var(--border-main)',
                                color: 'var(--text-muted)'
                            }}
                            title={t.guide_tooltip}
                        >
                            <HelpCircle size={18} />
                        </button>
                        <button 
                            type="button"
                            onClick={onClose} 
                            className="p-2 rounded-xl transition-colors cursor-pointer hover:bg-rose-500 hover:text-white"
                            style={{ color: 'var(--text-muted)' }}
                        >
                            <X size={20} />
                        </button>
                    </div>
                </header>

                {/* Body */}
                <div className="p-6 overflow-y-auto space-y-6 flex-1 custom-scrollbar">
                    
                    {/* 1. START METHOD */}
                    <div data-tour="4c-start-mode">
                        <label className="text-[11px] font-black uppercase tracking-wider block mb-2.5" style={{ color: 'var(--text-muted)' }}>
                            {t.start_mode_label}
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => setStartMode('library')}
                                className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                                    startMode === 'library'
                                        ? 'border-indigo-600 ring-2 ring-indigo-500/20'
                                        : 'hover:border-indigo-400'
                                }`}
                                style={{
                                    backgroundColor: startMode === 'library' ? 'var(--bg-surface)' : 'var(--bg-card)',
                                    borderColor: startMode === 'library' ? 'var(--brand-solid)' : 'var(--border-main)'
                                }}
                            >
                                <FileText size={22} className={startMode === 'library' ? 'text-indigo-500' : 'opacity-40'} />
                                <div className="mt-4">
                                    <div className="text-xs font-black text-inherit">{t.mode_library}</div>
                                    <div className="text-[10px] leading-tight mt-0.5" style={{ color: 'var(--text-muted)' }}>{t.mode_library_sub}</div>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setStartMode('quick');
                                    setLoadedSheet(null);
                                    setSelectedSheetId(null);
                                }}
                                className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${
                                    startMode === 'quick'
                                        ? 'border-indigo-600 ring-2 ring-indigo-500/20'
                                        : 'hover:border-indigo-400'
                                }`}
                                style={{
                                    backgroundColor: startMode === 'quick' ? 'var(--bg-surface)' : 'var(--bg-card)',
                                    borderColor: startMode === 'quick' ? 'var(--brand-solid)' : 'var(--border-main)'
                                }}
                            >
                                <Zap size={22} className={startMode === 'quick' ? 'text-indigo-500' : 'opacity-40'} />
                                <div className="mt-4">
                                    <div className="text-xs font-black text-inherit">{t.mode_quick}</div>
                                    <div className="text-[10px] leading-tight mt-0.5" style={{ color: 'var(--text-muted)' }}>{t.mode_quick_sub}</div>
                                </div>
                            </button>
                        </div>

                        {/* Inline Library Selector */}
                        {startMode === 'library' && (
                            <div 
                                className="mt-3 p-4 border rounded-2xl space-y-3 animate-in fade-in"
                                style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-main)'
                                }}
                            >
                                <div className="relative">
                                    <Search className="absolute left-3 top-2.5 opacity-40" size={14} />
                                    <input
                                        type="text"
                                        placeholder={t.search_placeholder}
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="w-full pl-9 pr-3 py-2 border rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                                        style={{
                                            backgroundColor: 'var(--bg-card)',
                                            borderColor: 'var(--border-main)',
                                            color: 'var(--text-main)'
                                        }}
                                    />
                                </div>

                                <div className="max-h-44 overflow-y-auto space-y-1.5 custom-scrollbar pr-1">
                                    {hasSourcePacket && (
                                        <div 
                                            onClick={() => {
                                                setSelectedSheetId('active_source_packet');
                                                setLoadedSheet({
                                                    id: 'active_source_packet',
                                                    title: t.current_active_material,
                                                    questions: sourcePacket
                                                });
                                                setQuestionCount(sourcePacket.length);
                                            }}
                                            className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                                                selectedSheetId === 'active_source_packet'
                                                    ? 'bg-indigo-600 text-white font-bold border-indigo-600 shadow-sm'
                                                    : 'hover:border-indigo-400'
                                            }`}
                                            style={selectedSheetId !== 'active_source_packet' ? {
                                                backgroundColor: 'var(--bg-card)',
                                                borderColor: 'var(--border-main)',
                                                color: 'var(--text-main)'
                                            } : {}}
                                        >
                                            <div className="flex items-center gap-2 truncate">
                                                <Layers size={14} className={selectedSheetId === 'active_source_packet' ? 'text-white' : 'text-indigo-500'} />
                                                <span className="truncate">{t.current_resource}</span>
                                            </div>
                                            <span className="text-[10px] opacity-80 shrink-0 font-mono">({sourcePacket.length} {t.questions_count})</span>
                                        </div>
                                    )}

                                    {isLoadingLibrary ? (
                                        <div className="py-6 text-center text-xs flex items-center justify-center gap-2" style={{ color: 'var(--text-muted)' }}>
                                            <Loader2 size={15} className="animate-spin text-indigo-500" />
                                            <span>{t.loading_files}</span>
                                        </div>
                                    ) : eligibleSheets.length > 0 ? (
                                        eligibleSheets.map(sheet => {
                                            const isSelected = selectedSheetId === sheet.id;
                                            return (
                                                <div
                                                    key={sheet.id}
                                                    onClick={() => handleSelectSheetItem(sheet)}
                                                    className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                                                        isSelected
                                                            ? 'bg-indigo-600 text-white font-bold border-indigo-600 shadow-sm'
                                                            : 'hover:border-indigo-400'
                                                    }`}
                                                    style={!isSelected ? {
                                                        backgroundColor: 'var(--bg-card)',
                                                        borderColor: 'var(--border-main)',
                                                        color: 'var(--text-main)'
                                                    } : {}}
                                                >
                                                    <div className="flex items-center gap-2 truncate pr-2">
                                                        <FileText size={14} className={isSelected ? 'text-white' : 'opacity-40'} />
                                                        <span className="truncate">{sheet.title}</span>
                                                    </div>
                                                    <span className={`text-[10px] shrink-0 font-mono ${isSelected ? 'text-white/80' : 'opacity-40'}`}>
                                                        {new Date(sheet.updated_at).toLocaleDateString(lang === 'sv' ? 'sv-SE' : 'en-US')}
                                                    </span>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="py-4 text-center text-xs italic" style={{ color: 'var(--text-muted)' }}>
                                            {t.no_sheets_found}
                                        </div>
                                    )}
                                </div>

                                {loadedSheet && (
                                    <div className="pt-3 border-t" style={{ borderColor: 'var(--border-main)' }}>
                                        <span className="text-[10px] font-black uppercase tracking-wider block mb-2" style={{ color: 'var(--text-muted)' }}>
                                            {t.strat_label}
                                        </span>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setImportStrategy('exact')}
                                                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                                    importStrategy === 'exact'
                                                        ? 'border-indigo-600 text-indigo-500 font-bold shadow-xs'
                                                        : 'hover:border-indigo-400'
                                                }`}
                                                style={{
                                                    backgroundColor: 'var(--bg-card)',
                                                    borderColor: importStrategy === 'exact' ? 'var(--brand-solid)' : 'var(--border-main)',
                                                    color: importStrategy === 'exact' ? 'var(--brand-solid)' : 'var(--text-muted)'
                                                }}
                                            >
                                                <div className="text-xs font-black">{t.strat_exact}</div>
                                                <div className="text-[10px] opacity-70 leading-tight mt-0.5">{t.strat_exact_sub}</div>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setImportStrategy('reroll_domain')}
                                                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                                    importStrategy === 'reroll_domain'
                                                        ? 'border-indigo-600 text-indigo-500 font-bold shadow-xs'
                                                        : 'hover:border-indigo-400'
                                                }`}
                                                style={{
                                                    backgroundColor: 'var(--bg-card)',
                                                    borderColor: importStrategy === 'reroll_domain' ? 'var(--brand-solid)' : 'var(--border-main)',
                                                    color: importStrategy === 'reroll_domain' ? 'var(--brand-solid)' : 'var(--text-muted)'
                                                }}
                                            >
                                                <div className="text-xs font-black">{t.strat_reroll}</div>
                                                <div className="text-[10px] opacity-70 leading-tight mt-0.5">{t.strat_reroll_sub}</div>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* 2. ROUND COUNT */}
                    <div data-tour="4c-rounds">
                        <label className="text-[11px] font-black uppercase tracking-wider block mb-2" style={{ color: 'var(--text-muted)' }}>
                            {t.rounds_label}
                        </label>
                        <div className="flex items-center gap-2">
                            {[5, 8, 10, 12].map(num => (
                                <button
                                    key={num}
                                    type="button"
                                    onClick={() => setQuestionCount(num)}
                                    className={`px-4 py-2.5 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                                        questionCount === num
                                            ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                                            : 'hover:border-indigo-400'
                                    }`}
                                    style={questionCount !== num ? {
                                        backgroundColor: 'var(--bg-surface)',
                                        borderColor: 'var(--border-main)',
                                        color: 'var(--text-main)'
                                    } : {}}
                                >
                                    {num}
                                </button>
                            ))}
                            <div className="flex items-center gap-1.5 ml-2">
                                <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>{t.custom}</span>
                                <input
                                    type="number"
                                    min={1}
                                    max={25}
                                    value={questionCount}
                                    onChange={(e) => setQuestionCount(Math.max(1, Math.min(25, parseInt(e.target.value, 10) || 1)))}
                                    className="w-16 p-2 border rounded-xl text-xs font-black text-center outline-none focus:ring-2 focus:ring-indigo-500"
                                    style={{
                                        backgroundColor: 'var(--bg-surface)',
                                        borderColor: 'var(--border-main)',
                                        color: 'var(--text-main)'
                                    }}
                                />
                                <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>{t.pcs}</span>
                            </div>
                        </div>
                    </div>

                    {/* 3. DEFAULT TIMER & SCORING */}
                    <div data-tour="4c-timer-scoring" className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                            <label className="text-[10px] font-black uppercase tracking-wider block mb-1.5" style={{ color: 'var(--text-muted)' }}>
                                {t.time_label}
                            </label>
                            <select
                                value={timerSeconds}
                                onChange={(e) => setTimerSeconds(parseInt(e.target.value, 10))}
                                className="w-full p-2.5 border rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                                style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-main)',
                                    color: 'var(--text-main)'
                                }}
                            >
                                <option value={0} style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}>{t.no_timer}</option>
                                <option value={15} style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}>15 {t.seconds}</option>
                                <option value={30} style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}>30 {t.seconds}</option>
                                <option value={45} style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}>45 {t.seconds}</option>
                                <option value={60} style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}>60 {t.seconds}</option>
                            </select>
                        </div>

                        <div>
                            <label className="text-[10px] font-black uppercase tracking-wider block mb-1.5" style={{ color: 'var(--text-muted)' }}>
                                {t.score_label}
                            </label>
                            <select
                                value={scoringMode}
                                onChange={(e) => setScoringMode(e.target.value)}
                                className="w-full p-2.5 border rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                                style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-main)',
                                    color: 'var(--text-main)'
                                }}
                            >
                                <option value="solo" style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}>{t.score_solo}</option>
                                <option value="formative" style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}>{t.score_formative}</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <footer 
                    className="p-4 px-6 border-t flex items-center justify-between shrink-0"
                    style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-main)'
                    }}
                >
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-xs font-bold transition-colors cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                    >
                        {t.cancel}
                    </button>

                    <button
                        data-tour="4c-launch"
                        type="button"
                        disabled={isGenerating || (startMode === 'library' && !loadedSheet)}
                        onClick={() => handleLaunch()}
                        className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-md shadow-indigo-600/20 active:scale-95 transition-all disabled:opacity-50 cursor-pointer"
                    >
                        {isGenerating ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                        <span>{t.start}</span>
                    </button>
                </footer>
            </div>

            {/* INTERACTIVE SPOTLIGHT WALKTHROUGH TOUR */}
            <SpotlightTour
                steps={fourCornersTourSteps}
                isOpen={isTourOpen}
                onClose={handleCloseTour}
                lang={lang}
            />
        </div>
    );
}