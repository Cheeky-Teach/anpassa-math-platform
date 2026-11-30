import React, { useState, useMemo, useEffect } from 'react';
import {
    X, Play, Trash2, Layers, Calculator, LayoutGrid, Loader2, Minus, Plus,
    HelpCircle, FileText, Search
} from 'lucide-react';
import SkillGraphExplorer from '../../shared/SkillGraphExplorer';
import { SKILL_GRAPH, getPrerequisiteChain } from '../../../constants/skillGraph';
import { generateDistractors, normalizeQuestionOptions } from '../../../lib/distractorGenerator';
import { extractDecodedAnswer } from '../../live/core/liveAnswerUtils';
import { useLibrary } from '../../../hooks/useLibrary';
import SpotlightTour from '../../shared/SpotlightTour';

export default function YouVsClassSetupModal({
    isOpen,
    onClose,
    onLaunch,
    sourcePacket = [],
    profile = null,
    lang = 'sv'
}) {
    const t = {
        sv: {
            title: "Konfigurera Du mot Klassen",
            source_label: "Välj källa",
            source_graph: "Kunskapskarta",
            source_library: "Sparat Material",
            step1: "1. Utforska nivåer, exempel & förkunskaper",
            step1_library: "1. Välj ett sparat material från biblioteket",
            search_placeholder: "Sök bland dina sparade material...",
            loading_files: "Laddar dina filer...",
            no_sheets_found: "Inga sparade material med frågor hittades.",
            sheet_strategy_label: "Uppgiftsläge från materialet",
            sheet_exact: "Exakta uppgifter",
            sheet_exact_sub: "Kopierar frågor och svarsalternativ direkt från materialet",
            sheet_reroll: "Nya tal från samma områden",
            sheet_reroll_sub: "Genererar nya uppgifter med samma områden och nivåer",
            step2: "2. Valda målområden & stegprogression",
            selected_list: "Målområden",
            ladder_mode_label: "Progression",
            mode_prereq_current: "Förkunskaper + Mål",
            mode_current_only: "Endast Målnivå",
            mode_current_next: "Mål + Nästa steg",
            mode_full: "Hela kedjan",
            step3: "3. Spelregler & Antal rundor",
            input_mode: "Svarsformat",
            mode_mc: "4 Alternativ (A–D)",
            mode_keypad: "Knappsats (Exakt)",
            total_rounds: "Antal rundor",
            baseline_pts: "Startpoäng",
            cancel: "Avbryt",
            start: "Starta Aktivitet",
            building: "Bygger frågestege..."
        },
        en: {
            title: "Configure You vs. Class",
            source_label: "Select Source",
            source_graph: "Skill Map",
            source_library: "Saved Material",
            step1: "1. Explore Levels, Examples & Prerequisites",
            step1_library: "1. Pick a Saved Resource from Library",
            search_placeholder: "Search your saved resources...",
            loading_files: "Loading your files...",
            no_sheets_found: "No saved resources with questions found.",
            sheet_strategy_label: "Question Strategy from Sheet",
            sheet_exact: "Exact Questions",
            sheet_exact_sub: "Copies questions and options directly from the saved sheet",
            sheet_reroll: "New Seeds from Same Topics",
            sheet_reroll_sub: "Generates fresh questions using the sheet's topics & levels",
            step2: "2. Selected Targets & Progression",
            selected_list: "Targets",
            ladder_mode_label: "Progression",
            mode_prereq_current: "Prereqs + Target",
            mode_current_only: "Target Only",
            mode_current_next: "Target + Next",
            mode_full: "Full Climb",
            step3: "3. Game Rules & Round Count",
            input_mode: "Answer Format",
            mode_mc: "4 Options (A–D)",
            mode_keypad: "Keypad (Exact)",
            total_rounds: "Rounds",
            baseline_pts: "Baseline",
            cancel: "Cancel",
            start: "Launch Activity",
            building: "Building ladder..."
        }
    }[lang] || {};

    const [focusedTarget, setFocusedTarget] = useState(null);

    // Interactive Spotlight Tour State
    const storageKey = 'has_seen_you_vs_class_setup_guide';
    const [showHelpModal, setShowHelpModal] = useState(false);

    useEffect(() => {
        if (isOpen && !localStorage.getItem(storageKey)) {
            const timer = setTimeout(() => setShowHelpModal(true), 350);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    const handleCloseTour = () => {
        localStorage.setItem(storageKey, 'true');
        setShowHelpModal(false);
    };

    const [sourceOrigin, setSourceOrigin] = useState('graph'); // 'graph' | 'library'
    const [selectedSheetId, setSelectedSheetId] = useState(null);
    const [loadedSheet, setLoadedSheet] = useState(null);
    const [sheetSearch, setSheetSearch] = useState('');
    const [sheetStrategy, setSheetStrategy] = useState('exact'); // 'exact' | 'reroll_seeds'

    const { savedSheets, isLoading: isLoadingLibrary } = useLibrary(profile, lang);

    const [selectedTargets, setSelectedTargets] = useState([]);

    const [ladderMode, setLadderMode] = useState('prereq_current');
    const [totalRounds, setTotalRounds] = useState(6);
    const [inputMode, setInputMode] = useState('multiple_choice');
    const [baselinePoints, setBaselinePoints] = useState(500);
    const [isBuilding, setIsBuilding] = useState(false);

    const youVsClassTourSteps = useMemo(() => [
        {
            selector: '[data-tour="yvc-explorer"]',
            title: {
                sv: '1. Välj målområde & nivå i kunskapskartan eller biblioteket',
                en: '1. Pick Target Topic & Level in Concept Map or Library'
            },
            description: {
                sv: 'Sök eller bläddra fram ett matematikområde i kunskapskartan, eller byt till Sparat Material för att hämta exakta uppgifter eller nya frön från ett sparat ark.',
                en: 'Search or browse a math topic in the skill map, or switch to Saved Material to pull exact questions or fresh seeds from a saved sheet.'
            }
        },
        {
            selector: '[data-tour="yvc-ladder"]',
            title: {
                sv: '2. Ställ in stegprogression',
                en: '2. Configure Ladder Progression'
            },
            description: {
                sv: 'Välj hur frågestegen ska byggas — t.ex. "Förkunskaper + Mål" för en stegvis klättring upp till målnivån, eller "Hela kedjan" från grund till fördjupning.',
                en: 'Choose how the question ladder builds — e.g. "Prereqs + Target" for a scaffolded climb up to your goal, or "Full Climb" from basics to challenge.'
            }
        },
        {
            selector: '[data-tour="yvc-rules"]',
            title: {
                sv: '3. Välj svarsformat, rundor & startpoäng',
                en: '3. Set Answer Format, Rounds & Baseline Points'
            },
            description: {
                sv: 'Välj mellan 4 svarsalternativ (A–D) eller exakt knappsats, antal rundor (4–12) samt startpoäng för utmanaren och klassen (mobben).',
                en: 'Pick between 4 multiple-choice options (A–D) or exact keypad input, round count (4–12), and starting baseline points for the challenger and mob.'
            }
        },
        {
            selector: '[data-tour="yvc-launch"]',
            title: {
                sv: '4. Starta duellen (1 vs 100)',
                en: '4. Launch the Duel (1 vs 100)'
            },
            description: {
                sv: 'När du har valt minst ett målområde eller sparat material klickar du på "Starta Aktivitet". Eleverna ansluter med rumskoden och du slumpar fram en utmanare till Heta Stolen!',
                en: 'Once you have picked a target or saved sheet, click "Launch Activity". Students join via room PIN and you spin to pick a challenger for the Hot Seat!'
            }
        }
    ], []);

    const selectedNodeIds = useMemo(() => {
        return new Set(selectedTargets.map(item => `${item.topicId}:${item.level}`));
    }, [selectedTargets]);

    const extractSheetQuestions = (sheet) => {
        if (!sheet) return [];
        if (sheet.type === 'board') return sheet.packet?.livePacket || [];
        if (Array.isArray(sheet.packet)) return sheet.packet;
        return sheet.packet?.questions || [];
    };

    const eligibleSheets = useMemo(() => {
        return (savedSheets || []).filter((sheet) => {
            const matchesQuery = (sheet.title || '').toLowerCase().includes(sheetSearch.toLowerCase());
            const questions = extractSheetQuestions(sheet);
            return matchesQuery && Array.isArray(questions) && questions.length > 0;
        });
    }, [savedSheets, sheetSearch]);

    const hasSourcePacket = Array.isArray(sourcePacket) && sourcePacket.length > 0;

    if (!isOpen) return null;

    const handleSelectSheet = (sheet) => {
        const questions = extractSheetQuestions(sheet);
        setSelectedSheetId(sheet.id);
        setLoadedSheet({
            id: sheet.id,
            title: sheet.title,
            type: sheet.type,
            questions
        });
        if (questions.length > 0) {
            setTotalRounds(Math.max(2, Math.min(20, questions.length)));
        }
    };

    const handleAddNodeFromExplorer = (node) => {
        if (!node) return;
        const lvl = Number(node.level);
        const exists = selectedTargets.some(
            item => item.topicId === node.topicId && Number(item.level) === lvl
        );
        if (exists) return;

        setSelectedTargets(prev => [
            ...prev,
            {
                topicId: node.topicId,
                level: lvl,
                label: node.topicLabel?.[lang] || node.topicLabel?.sv || node.topicId,
                levelDesc: node.levelDesc?.[lang] || node.levelDesc?.sv || ''
            }
        ]);
    };

    const handleRemoveTarget = (idx) => {
        setSelectedTargets(prev => prev.filter((_, i) => i !== idx));
    };

    const buildCustomLadderSteps = () => {
        if (selectedTargets.length === 0) return [];

        const chains = selectedTargets.map(target => {
            const nodeKey = `${target.topicId}:${target.level}`;
            const graphNode = SKILL_GRAPH[nodeKey];
            const targetNode = {
                topicId: target.topicId,
                level: Number(target.level),
                topicLabel: graphNode?.topicLabel || { sv: target.label, en: target.label },
                levelDesc: graphNode?.levelDesc || { sv: target.levelDesc, en: target.levelDesc },
                sampleVariationKey: graphNode?.sampleVariationKey || null
            };

            const sameTopicUnlocks = (graphNode?.unlocks || [])
                .map(id => SKILL_GRAPH[id])
                .filter(n => n && n.topicId === target.topicId)
                .sort((a, b) => Number(a.level) - Number(b.level));
            const nextLevelNode = sameTopicUnlocks[0] || null;

            let nodes = [];

            if (ladderMode === 'current_only') {
                nodes = [targetNode];
            } else if (ladderMode === 'prereq_current') {
                const chain = getPrerequisiteChain(target.topicId, target.level, 2);
                nodes = chain.length > 0 ? chain.slice(-3) : [targetNode];
            } else if (ladderMode === 'current_next') {
                nodes = [targetNode];
                if (nextLevelNode) nodes.push(nextLevelNode);
            } else {
                const chain = getPrerequisiteChain(target.topicId, target.level, 2);
                nodes = chain.length > 0 ? chain.slice(-3) : [targetNode];
                if (nextLevelNode) nodes.push(nextLevelNode);
            }

            return nodes;
        });

        const baseSequence = [];
        const maxLen = Math.max(...chains.map(c => c.length));
        for (let stepIdx = 0; stepIdx < maxLen; stepIdx++) {
            for (let cIdx = 0; cIdx < chains.length; cIdx++) {
                if (chains[cIdx][stepIdx]) {
                    baseSequence.push(chains[cIdx][stepIdx]);
                }
            }
        }

        const count = Math.max(1, Math.min(20, Number(totalRounds) || 6));
        const finalSteps = [];
        for (let i = 0; i < count; i++) {
            const mappedIdx = Math.floor((i * baseSequence.length) / count);
            finalSteps.push(baseSequence[mappedIdx]);
        }

        return finalSteps;
    };

    const toYouVsClassRound = (raw, roundIndex, fallbackTopic = 'equations', fallbackLevel = 1) => {
        const rd = raw.renderData || raw.resolvedData?.renderData || raw.data?.renderData || raw || {};
        const resolved = raw.resolvedData || raw;
        const rawAnswer =
            extractDecodedAnswer(resolved) ||
            extractDecodedAnswer(rd) ||
            extractDecodedAnswer(raw) ||
            raw.answer ||
            rd.answer ||
            '';
        const topicId = raw.topicId || resolved.topicId || rd.topicId || raw.topic_ids?.[0] || fallbackTopic;
        const level = Number(resolved.level || rd.level || raw.level || fallbackLevel);

        let options = null;
        let expectedAnswer = rawAnswer;

        if (inputMode === 'multiple_choice') {
            const existingOpts = rd.options || raw.options || resolved.options;
            if (Array.isArray(existingOpts) && existingOpts.length === 4) {
                options = normalizeQuestionOptions(existingOpts, rawAnswer);
            } else {
                options = generateDistractors({
                    correctAnswer: rawAnswer,
                    topicId,
                    renderData: { ...rd, options: null },
                    resolvedData: resolved,
                    raw
                });
            }
            const correctOpt = options.find(o => o.isCorrect || String(o.label) === String(rawAnswer));
            expectedAnswer = correctOpt ? correctOpt.id : 'A';
        }

        return {
            id: crypto.randomUUID(),
            roundIndex,
            topicId,
            level,
            variationKey: raw.variationKey || resolved.variationKey || null,
            name: raw.name || `${topicId} (${lang === 'sv' ? 'Nivå' : 'Lvl'} ${level})`,
            wordProblem: Boolean(raw.wordProblem || resolved.wordProblem || rd.isWordProblemApplied),
            inputMode,
            showText: raw.showText !== false,
            showLatex: raw.showLatex !== undefined ? raw.showLatex : true,
            showVisual: raw.showVisual !== false,
            renderData: {
                ...rd,
                options,
                answer: expectedAnswer,
                rawAnswerValue: rawAnswer
            },
            responseSpec: {
                type: inputMode === 'multiple_choice' ? 'single_choice' : 'standard',
                answer: expectedAnswer,
                options
            }
        };
    };

    const handleLaunchFromSavedSheet = async () => {
        const rawList = loadedSheet?.questions || [];
        if (rawList.length === 0) return;

        setIsBuilding(true);
        try {
            const count = Math.max(1, Math.min(20, Number(totalRounds) || rawList.length));
            let finalRounds = [];

            if (sheetStrategy === 'exact') {
                finalRounds = Array.from({ length: count }).map((_, idx) => {
                    const rawItem = rawList[idx % rawList.length];
                    return toYouVsClassRound(rawItem, idx);
                });
            } else {
                const seeds = rawList.map((q) => {
                    const resolved = q.resolvedData || q;
                    const rd = q.renderData || resolved.renderData || {};
                    const rawTopic = q.topicId || resolved.topicId || rd.topicId || q.topic_ids?.[0] || null;
                    const topicId = rawTopic && rawTopic !== 'imported' && rawTopic !== 'custom' ? rawTopic : null;
                    const level = Number(resolved.level || rd.level || q.level || 1);
                    return {
                        topicId,
                        level,
                        variationKey: q.variationKey || resolved.variationKey || null,
                        fallbackRaw: q
                    };
                });

                const generated = await Promise.all(
                    Array.from({ length: count }).map(async (_, idx) => {
                        const seed = seeds[idx % seeds.length];
                        if (!seed.topicId) {
                            return toYouVsClassRound(seed.fallbackRaw, idx);
                        }
                        const params = new URLSearchParams({
                            topic: seed.topicId,
                            level: String(seed.level),
                            lang,
                            wordProblem: 'false'
                        });
                        if (seed.variationKey) params.set('variation', seed.variationKey);

                        try {
                            const res = await fetch(`/api/question?${params.toString()}`);
                            if (!res.ok) {
                                return toYouVsClassRound(seed.fallbackRaw, idx, seed.topicId, seed.level);
                            }
                            const data = await res.json();
                            return toYouVsClassRound(
                                {
                                    ...data,
                                    name: `${seed.topicId} (${lang === 'sv' ? 'Nivå' : 'Lvl'} ${seed.level})`
                                },
                                idx,
                                seed.topicId,
                                seed.level
                            );
                        } catch {
                            return toYouVsClassRound(seed.fallbackRaw, idx, seed.topicId, seed.level);
                        }
                    })
                );

                finalRounds = generated.filter(Boolean).map((r, i) => ({ ...r, roundIndex: i }));
            }

            if (finalRounds.length === 0) {
                alert(lang === 'sv' ? "Kunde inte läsa in frågor från valt material." : "Could not load questions from selected resource.");
                return;
            }

            onLaunch({
                title: loadedSheet.title || undefined,
                sheetId: loadedSheet.type === 'activity_you_vs_class' ? loadedSheet.id : null,
                initialQuestions: finalRounds,
                settings: {
                    inputMode,
                    baselinePoints,
                    totalRounds: finalRounds.length,
                    ladderMode: sheetStrategy,
                    timerSeconds: 0
                }
            });
            onClose();
        } finally {
            setIsBuilding(false);
        }
    };

    const handleLaunch = async () => {
        if (sourceOrigin === 'library') {
            await handleLaunchFromSavedSheet();
            return;
        }

        if (selectedTargets.length === 0) return;
        setIsBuilding(true);

        try {
            const steps = buildCustomLadderSteps();
            const fetchedRounds = await Promise.all(
                steps.map(async (step, idx) => {
                    const url = `/api/question?topic=${step.topicId}&level=${step.level}&lang=${lang}&wordProblem=false`;
                    try {
                        const res = await fetch(url);
                        if (!res.ok) return null;
                        const data = await res.json();
                        const rd = data.renderData || {};
                        const rawAnswer = extractDecodedAnswer(data) || extractDecodedAnswer(rd) || data.answer || rd.answer || '';

                        let options = [];
                        let expectedAnswer = rawAnswer;

                        if (inputMode === 'multiple_choice') {
                            const rawExisting = data.options || rd.options;
                            if (Array.isArray(rawExisting) && rawExisting.length === 4) {
                                options = normalizeQuestionOptions(rawExisting, rawAnswer);
                            } else {
                                options = generateDistractors({
                                    correctAnswer: rawAnswer,
                                    topicId: step.topicId,
                                    renderData: { ...rd, options: null },
                                    raw: data
                                });
                            }
                            const correctOpt = options.find(o => o.isCorrect || String(o.label) === String(rawAnswer));
                            expectedAnswer = correctOpt ? correctOpt.id : 'A';
                        }

                        const topicTitle = step.topicLabel?.[lang] || step.topicLabel?.sv || step.topicId;

                        return {
                            id: crypto.randomUUID(),
                            roundIndex: idx,
                            topicId: step.topicId,
                            level: step.level,
                            variationKey: data.variationKey || step.sampleVariationKey || null,
                            name: `${topicTitle} (${lang === 'sv' ? 'Nivå' : 'Lvl'} ${step.level})`,
                            inputMode,
                            showText: true,
                            showLatex: true,
                            showVisual: true,
                            renderData: {
                                ...rd,
                                options: inputMode === 'multiple_choice' ? options : null,
                                answer: expectedAnswer,
                                rawAnswerValue: rawAnswer
                            },
                            responseSpec: {
                                type: inputMode === 'multiple_choice' ? 'single_choice' : 'standard',
                                answer: expectedAnswer,
                                options: inputMode === 'multiple_choice' ? options : null
                            }
                        };
                    } catch (err) {
                        console.warn("[YouVsClassSetupModal] Skipping failed step:", step, err);
                        return null;
                    }
                })
            );

            const validRounds = fetchedRounds.filter(Boolean).map((r, i) => ({ ...r, roundIndex: i }));
            if (validRounds.length === 0) {
                alert(lang === 'sv' ? "Kunde inte hämta frågor för valt område." : "Could not generate questions for selected topic.");
                return;
            }

            onLaunch({
                initialQuestions: validRounds,
                settings: {
                    inputMode,
                    baselinePoints,
                    totalRounds: validRounds.length,
                    ladderMode,
                    timerSeconds: 0,
                    targets: selectedTargets
                }
            });
            onClose();
        } finally {
            setIsBuilding(false);
        }
    };

    const ZPD_MODES = [
        { id: 'prereq_current', label: t.mode_prereq_current },
        { id: 'current_only', label: t.mode_current_only },
        { id: 'current_next', label: t.mode_current_next },
        { id: 'full', label: t.mode_full }
    ];

    const canLaunch = sourceOrigin === 'library'
        ? Boolean(loadedSheet?.questions?.length)
        : selectedTargets.length > 0;

    return (
        <div className="fixed inset-0 z-[550] bg-black/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 animate-in fade-in duration-150 select-none font-sans">
            <div className="bg-[var(--bg-card)] text-[var(--text-main)] border border-[var(--border-strong)] rounded-2xl shadow-2xl w-full max-w-[1440px] h-[92vh] lg:h-[86vh] flex flex-col overflow-hidden">
                
                {/* Compact Header */}
                <header className="px-5 py-3 border-b border-[var(--border-main)] bg-[var(--bg-surface)] flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2.5">
                        <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 font-mono font-extrabold text-xs">
                            You vs. Class
                        </span>
                        <h2 className="text-sm sm:text-base font-extrabold tracking-tight">{t.title}</h2>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setShowHelpModal(true)}
                            className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
                            title={lang === 'sv' ? "Hjälp & Spelregler" : "Help & Rules"}
                        >
                            <HelpCircle size={18} />
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
                        >
                            <X size={18} />
                        </button>
                    </div>
                </header>

                {/* 3-PANE HORIZONTAL COCKPIT (ZERO VERTICAL PAGE SCROLL) */}
                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden bg-[var(--bg-canvas)]">
                    
                    {/* LEFT & CENTER PANES (8 Cols): Step 1 — Skill Map OR Saved Sheet Picker */}
                    <div
                        data-tour="yvc-explorer"
                        className="lg:col-span-8 p-4 flex flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-[var(--border-main)]"
                    >
                        <div className="flex items-center justify-between gap-2 mb-2 shrink-0">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                {sourceOrigin === 'library' ? t.step1_library : t.step1}
                            </span>

                            <div className="flex items-center bg-[var(--bg-surface)] p-0.5 rounded-xl border border-[var(--border-main)]">
                                <button
                                    type="button"
                                    onClick={() => setSourceOrigin('graph')}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                                        sourceOrigin === 'graph'
                                            ? 'bg-emerald-600 text-white shadow-2xs'
                                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                                    }`}
                                >
                                    <Layers size={12} />
                                    <span>{t.source_graph}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSourceOrigin('library')}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                                        sourceOrigin === 'library'
                                            ? 'bg-emerald-600 text-white shadow-2xs'
                                            : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                                    }`}
                                >
                                    <FileText size={12} />
                                    <span>{t.source_library}</span>
                                </button>
                            </div>
                        </div>

                        {sourceOrigin === 'graph' ? (
                            <div className="flex-1 min-h-0">
                                <SkillGraphExplorer
                                    mode="teacher_picker"
                                    lang={lang}
                                    focusedTarget={focusedTarget}
                                    onFocusChange={setFocusedTarget}
                                    onAddNode={handleAddNodeFromExplorer}
                                    selectedNodeIds={selectedNodeIds}
                                    showCategoryBrowser={true}
                                    compactHorizontal={true}
                                />
                            </div>
                        ) : (
                            <div className="flex-1 min-h-0 bg-[var(--bg-card)] border border-[var(--border-strong)] rounded-2xl p-4 flex flex-col gap-3 overflow-hidden">
                                <div className="relative shrink-0">
                                    <Search className="absolute left-3 top-2.5 text-[var(--text-muted)]" size={14} />
                                    <input
                                        type="text"
                                        value={sheetSearch}
                                        onChange={(e) => setSheetSearch(e.target.value)}
                                        placeholder={t.search_placeholder}
                                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-main)] text-xs font-bold outline-none focus:border-emerald-600"
                                    />
                                </div>

                                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
                                    {hasSourcePacket && (
                                        <button
                                            type="button"
                                            onClick={() => handleSelectSheet({
                                                id: 'active_source_packet',
                                                title: lang === 'sv' ? 'Aktivt Material' : 'Active Resource',
                                                type: 'packet',
                                                packet: sourcePacket
                                            })}
                                            className={`w-full p-3 rounded-xl border text-left text-xs flex items-center justify-between cursor-pointer transition-all ${
                                                selectedSheetId === 'active_source_packet'
                                                    ? 'bg-emerald-600 text-white border-emerald-600 font-bold shadow-2xs'
                                                    : 'bg-[var(--bg-surface)] border-[var(--border-main)] hover:border-emerald-600'
                                            }`}
                                        >
                                            <span className="flex items-center gap-2 truncate font-bold">
                                                <Layers size={14} />
                                                <span className="truncate">{lang === 'sv' ? 'Aktivt Material (Nuvarande)' : 'Active Resource (Current)'}</span>
                                            </span>
                                            <span className="font-mono text-[11px] opacity-85 shrink-0">
                                                {sourcePacket.length} {lang === 'sv' ? 'frågor' : 'items'}
                                            </span>
                                        </button>
                                    )}

                                    {isLoadingLibrary ? (
                                        <div className="py-10 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                                            <Loader2 size={15} className="animate-spin text-emerald-600" />
                                            <span>{t.loading_files}</span>
                                        </div>
                                    ) : eligibleSheets.length > 0 ? (
                                        eligibleSheets.map((sheet) => {
                                            const isSelected = selectedSheetId === sheet.id;
                                            const qCount = extractSheetQuestions(sheet).length;
                                            return (
                                                <button
                                                    key={sheet.id}
                                                    type="button"
                                                    onClick={() => handleSelectSheet(sheet)}
                                                    className={`w-full p-3 rounded-xl border text-left text-xs flex items-center justify-between cursor-pointer transition-all ${
                                                        isSelected
                                                            ? 'bg-emerald-600 text-white border-emerald-600 font-bold shadow-2xs'
                                                            : 'bg-[var(--bg-surface)] border-[var(--border-main)] hover:border-emerald-600'
                                                    }`}
                                                >
                                                    <span className="flex items-center gap-2 truncate pr-2">
                                                        <FileText size={14} className="shrink-0" />
                                                        <span className="truncate font-bold">{sheet.title}</span>
                                                    </span>
                                                    <span className="font-mono text-[11px] opacity-85 shrink-0">
                                                        {qCount} {lang === 'sv' ? 'frågor' : 'items'}
                                                    </span>
                                                </button>
                                            );
                                        })
                                    ) : (
                                        <div className="py-8 text-center text-xs italic text-[var(--text-muted)]">
                                            {t.no_sheets_found}
                                        </div>
                                    )}
                                </div>

                                {loadedSheet && (
                                    <div className="pt-3 border-t border-[var(--border-main)] space-y-2 shrink-0">
                                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] block">
                                            {t.sheet_strategy_label}
                                        </span>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setSheetStrategy('exact')}
                                                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                                    sheetStrategy === 'exact'
                                                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-600 text-emerald-900 dark:text-emerald-200'
                                                        : 'bg-[var(--bg-surface)] border-[var(--border-main)] text-[var(--text-muted)]'
                                                }`}
                                            >
                                                <div className="text-xs font-extrabold">{t.sheet_exact}</div>
                                                <div className="text-[10px] opacity-80 leading-tight mt-0.5">{t.sheet_exact_sub}</div>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setSheetStrategy('reroll_seeds')}
                                                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                                    sheetStrategy === 'reroll_seeds'
                                                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-600 text-emerald-900 dark:text-emerald-200'
                                                        : 'bg-[var(--bg-surface)] border-[var(--border-main)] text-[var(--text-muted)]'
                                                }`}
                                            >
                                                <div className="text-xs font-extrabold">{t.sheet_reroll}</div>
                                                <div className="text-[10px] opacity-80 leading-tight mt-0.5">{t.sheet_reroll_sub}</div>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* RIGHT PANE (4 Cols): Step 2 (Targets & Ladder) + Step 3 (Rules) + Launch */}
                    <div className="lg:col-span-4 p-4 flex flex-col justify-between min-h-0 bg-[var(--bg-surface)]/40 gap-3">
                        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-4 pr-0.5">
                            
                            {/* STEP 2: SELECTED TARGETS & ZPD LADDER (OR SELECTED SAVED SHEET SUMMARY) */}
                            <div data-tour="yvc-ladder" className="space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                        {t.step2}
                                    </span>
                                    <span className="text-[11px] font-mono font-bold text-[var(--text-muted)]">
                                        {sourceOrigin === 'library'
                                            ? (loadedSheet ? `${loadedSheet.questions.length} ${lang === 'sv' ? 'frågor' : 'items'}` : '0')
                                            : `${selectedTargets.length} ${t.selected_list.toLowerCase()}`}
                                    </span>
                                </div>

                                {sourceOrigin === 'library' ? (
                                    <div className="bg-[var(--bg-card)] border border-[var(--border-strong)] rounded-2xl p-3 space-y-2">
                                        {loadedSheet ? (
                                            <>
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-xs font-extrabold truncate">{loadedSheet.title}</span>
                                                    <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-mono text-[10px] font-bold shrink-0">
                                                        {sheetStrategy === 'exact' ? t.sheet_exact : t.sheet_reroll}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-[var(--text-muted)]">
                                                    {sheetStrategy === 'exact' ? t.sheet_exact_sub : t.sheet_reroll_sub}
                                                </p>
                                            </>
                                        ) : (
                                            <p className="text-xs text-[var(--text-muted)] text-center py-2">
                                                {lang === 'sv' ? 'Välj ett sparat material till vänster.' : 'Select a saved resource on the left.'}
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <div className="bg-[var(--bg-card)] border border-[var(--border-strong)] rounded-2xl p-3 space-y-2.5">
                                        {selectedTargets.length === 0 ? (
                                            <p className="text-xs text-[var(--text-muted)] text-center py-2">
                                                {lang === 'sv' ? 'Välj minst ett målområde till vänster.' : 'Select at least one target on the left.'}
                                            </p>
                                        ) : (
                                            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto custom-scrollbar">
                                                {selectedTargets.map((item, idx) => (
                                                    <div
                                                        key={`${item.topicId}-${item.level}`}
                                                        className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 text-xs font-bold flex items-center gap-1.5"
                                                    >
                                                        <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-emerald-600 text-white shrink-0">
                                                            N{item.level}
                                                        </span>
                                                        <span className="truncate max-w-[165px]">{item.label}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveTarget(idx)}
                                                            className="text-emerald-700 dark:text-emerald-300 hover:text-rose-600 cursor-pointer shrink-0"
                                                        >
                                                            <Trash2 size={12} />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        <div className="pt-2 border-t border-[var(--border-main)] space-y-1.5">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                                                <Layers size={11} className="text-emerald-600" />
                                                <span>{t.ladder_mode_label}</span>
                                            </span>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                {ZPD_MODES.map(mode => (
                                                    <button
                                                        key={mode.id}
                                                        type="button"
                                                        onClick={() => setLadderMode(mode.id)}
                                                        className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border text-center transition-all cursor-pointer ${
                                                            ladderMode === mode.id
                                                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                                                                : 'bg-[var(--bg-surface)] border-[var(--border-main)] text-[var(--text-main)] hover:border-emerald-500'
                                                        }`}
                                                    >
                                                        {mode.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* STEP 3: GAME RULES & ROUND COUNT */}
                            <div data-tour="yvc-rules" className="space-y-2.5">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                                    {t.step3}
                                </span>

                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setInputMode('multiple_choice')}
                                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                                            inputMode === 'multiple_choice'
                                                ? 'bg-[var(--bg-card)] border-emerald-600 ring-2 ring-emerald-500/20'
                                                : 'bg-[var(--bg-card)] border-[var(--border-main)] opacity-75 hover:opacity-100'
                                        }`}
                                    >
                                        <LayoutGrid size={15} className="text-emerald-600 shrink-0" />
                                        <span className="text-xs font-extrabold leading-tight">{t.mode_mc}</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setInputMode('keypad')}
                                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                                            inputMode === 'keypad'
                                                ? 'bg-[var(--bg-card)] border-emerald-600 ring-2 ring-emerald-500/20'
                                                : 'bg-[var(--bg-card)] border-[var(--border-main)] opacity-75 hover:opacity-100'
                                        }`}
                                    >
                                        <Calculator size={15} className="text-sky-600 shrink-0" />
                                        <span className="text-xs font-extrabold leading-tight">{t.mode_keypad}</span>
                                    </button>
                                </div>

                                {/* Round Count + Baseline Points */}
                                <div className="bg-[var(--bg-card)] border border-[var(--border-main)] rounded-xl p-3 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                                            {t.total_rounds}
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => setTotalRounds(prev => Math.max(2, prev - 1))}
                                                className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center cursor-pointer hover:border-emerald-600"
                                            >
                                                <Minus size={12} />
                                            </button>
                                            <span className="font-mono text-xs font-extrabold w-6 text-center">{totalRounds}</span>
                                            <button
                                                type="button"
                                                onClick={() => setTotalRounds(prev => Math.min(20, prev + 1))}
                                                className="w-6 h-6 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] flex items-center justify-center cursor-pointer hover:border-emerald-600"
                                            >
                                                <Plus size={12} />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex gap-1.5">
                                        {[4, 6, 8, 10, 12].map(n => (
                                            <button
                                                key={n}
                                                type="button"
                                                onClick={() => setTotalRounds(n)}
                                                className={`flex-1 py-1 rounded-lg text-xs font-mono font-bold border cursor-pointer ${
                                                    totalRounds === n
                                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                                        : 'bg-[var(--bg-surface)] border-[var(--border-main)]'
                                                }`}
                                            >
                                                {n}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="pt-2 border-t border-[var(--border-main)] flex items-center justify-between gap-2">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                                            {t.baseline_pts}
                                        </span>
                                        <div className="flex gap-1">
                                            {[300, 500, 1000].map(pts => (
                                                <button
                                                    key={pts}
                                                    type="button"
                                                    onClick={() => setBaselinePoints(pts)}
                                                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border cursor-pointer ${
                                                        baselinePoints === pts
                                                            ? 'bg-amber-500 text-white border-amber-500'
                                                            : 'bg-[var(--bg-surface)] border-[var(--border-main)]'
                                                    }`}
                                                >
                                                    {pts}p
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Pinned Launch Footer inside Right Pane */}
                        <div className="pt-3 border-t border-[var(--border-main)] flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                            >
                                {t.cancel}
                            </button>

                            <button
                                data-tour="yvc-launch"
                                type="button"
                                disabled={isBuilding || !canLaunch}
                                onClick={handleLaunch}
                                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
                            >
                                {isBuilding ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
                                <span>{isBuilding ? t.building : `${t.start} (${totalRounds})`}</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* INTERACTIVE SPOTLIGHT WALKTHROUGH TOUR */}
                <SpotlightTour
                    steps={youVsClassTourSteps}
                    isOpen={showHelpModal}
                    onClose={handleCloseTour}
                    lang={lang}
                />
            </div>
        </div>
    );
}