/* eslint-disable react-refresh/only-export-components */
// src/widgets/WidgetRegistry.jsx
import { useRef, useEffect, useState, lazy } from 'react';

// =============================================================================
// ASYNC WIDGET IMPORTS (Code Splitting)
// =============================================================================
const HorizonWidget = lazy(() => import('@widgets/horizon/HorizonWidget'));
const TodaysMastiWidget = lazy(() => import('@widgets/todays-masti/TodaysMastiWidget'));
const ScratchpadWidget = lazy(() => import('@widgets/scratchpad/ScratchpadWidget'));
const FocusWidget = lazy(() => import('@widgets/focus/FocusWidget'));
const HabitsWidget = lazy(() => import('@widgets/habits/HabitsWidget'));
const BooknookWidget = lazy(() => import('@widgets/booknook/BooknookWidget'));
const MeoartistWidget = lazy(() => import('@widgets/meoartist/MeoartistWidget'));
const WordleWidget = lazy(() => import('@widgets/wordle/WordleWidget'));
const TriviaWidget = lazy(() => import('@widgets/trivia/TriviaWidget'));

// =============================================================================
// TELEMETRY HOC
// =============================================================================
const withTelemetry = (WrappedComponent, widgetType) => {
    return function TelemetryWrapper(props) {
        const renderCount = useRef(0);

        const initTime = useRef(performance.now());
        const mountLatency = useRef(0);
        const isMounted = useRef(false);

        const [liveView, setLiveView] = useState('lobby');
        const [liveScope, setLiveScope] = useState('ISOLATED_SOLO');

        renderCount.current += 1;

        useEffect(() => {
            if (!isMounted.current) {
                mountLatency.current = Math.round(performance.now() - initTime.current);
                isMounted.current = true;
            }

            const event = new CustomEvent('widget_telemetry_uplink', {
                detail: {
                    type: widgetType,
                    data: {
                        renders: renderCount.current,
                        mountTime: mountLatency.current,
                        view: liveView,
                        syncScope: liveScope,
                    },
                },
            });
            window.dispatchEvent(event);
        }, [liveView, liveScope]);

        return (
            <WrappedComponent
                {...props}
                reportTelemetryView={setLiveView}
                reportTelemetryScope={setLiveScope}
            />
        );
    };
};

// =============================================================================
// REGISTRY DICTIONARY (Full 9-Widget V1 Roster: 7 Core + 2 Play)
// Desktop: completely free-resize (only minDW/minDH floors).
// Mobile: global 4×1 min and 12×3 max enforced by Grid.jsx; optional
//         allowedMobileSizes snaps mobile resizing to clean discrete steps.
// =============================================================================
export const WIDGET_DICTIONARY = {
    'goal-countdown': {
        name: 'Goal',
        category: 'Core',
        component: withTelemetry(HorizonWidget, 'goal-countdown'),
        oDW: 6, oDH: 1, minDW: 3, minDH: 1,
        oMW: 12, oMH: 1, minMW: 4, minMH: 1,
    },
    'weekly-stats': {
        name: 'TODO',
        category: 'Core',
        component: withTelemetry(TodaysMastiWidget, 'weekly-stats'),
        oDW: 4, oDH: 2, minDW: 2, minDH: 1,
        oMW: 5, oMH: 1, minMW: 5, minMH: 1,
    },
    'scratchpad': {
        name: 'Scratchpad',
        category: 'Core',
        component: withTelemetry(ScratchpadWidget, 'scratchpad'),
        oDW: 4, oDH: 2, minDW: 3, minDH: 2,
        oMW: 12, oMH: 2, minMW: 6, minMH: 2,
    },
    'focus-clock': {
        name: 'Focus',
        category: 'Core',
        component: withTelemetry(FocusWidget, 'focus-clock'),
        oDW: 4, oDH: 2, minDW: 3, minDH: 1,
        oMW: 12, oMH: 1, minMW: 6, minMH: 1,
    },
    'daily-habits': {
        name: 'Habits',
        category: 'Core',
        component: withTelemetry(HabitsWidget, 'daily-habits'),
        oDW: 6, oDH: 3, minDW: 4, minDH: 2,
        oMW: 12, oMH: 2, minMW: 6, minMH: 2,
        allowedMobileSizes: [
            [6, 2],
            [12, 2],
            [12, 3],
        ],
    },
    'booknook': {
        name: 'Booknook',
        category: 'Core',
        component: withTelemetry(BooknookWidget, 'booknook'),
        oDW: 4, oDH: 2, minDW: 4, minDH: 2,
        oMW: 12, oMH: 2, minMW: 6, minMH: 2,
    },
    'meoartist': {
        name: 'Meoartist',
        category: 'Core',
        component: withTelemetry(MeoartistWidget, 'meoartist'),
        oDW: 4, oDH: 2, minDW: 4, minDH: 2,
        oMW: 12, oMH: 2, minMW: 6, minMH: 2,
        allowedMobileSizes: [
            [6, 2],
            [12, 2],
            [12, 3],
        ],
    },
    'wordle': {
        name: 'Wordle',
        category: 'Play',
        component: withTelemetry(WordleWidget, 'wordle'),
        oDW: 4, oDH: 4, minDW: 3, minDH: 3,
        oMW: 12, oMH: 3, minMW: 12, minMH: 3,
        allowedMobileSizes: [[12, 3]],
    },
    'trivia': {
        name: 'Trivia',
        category: 'Play',
        component: withTelemetry(TriviaWidget, 'trivia'),
        oDW: 4, oDH: 3, minDW: 3, minDH: 3,
        oMW: 12, oMH: 3, minMW: 12, minMH: 3,
        allowedMobileSizes: [[12, 3]],
    },
};
