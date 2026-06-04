/**
 * useSSEChat — React hook for streaming chat with the planner-executor backend.
 * 
 * Manages SSE connection lifecycle, parses events, and updates streaming state.
 */

import { useState, useCallback, useRef } from 'react';
import type { PlanStep, StreamingState, SSEEvent } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

interface UseSSEChatOptions {
    onComplete?: (answer: string, metadata?: Record<string, unknown>) => void;
    onError?: (error: string) => void;
}

interface UseSSEChatReturn {
    streamingState: StreamingState;
    sendStreamingMessage: (prompt: string, conversationId?: string) => Promise<void>;
    cancelStream: () => void;
    isStreaming: boolean;
}

const initialStreamingState: StreamingState = {
    isStreaming: false,
    plan: null,
    planVersion: 0,
    currentStepIndex: null,
    replans: 0,
    finalAnswer: null,
    error: null
};

export function useSSEChat(options?: UseSSEChatOptions): UseSSEChatReturn {
    const [streamingState, setStreamingState] = useState<StreamingState>(initialStreamingState);
    const abortControllerRef = useRef<AbortController | null>(null);

    const cancelStream = useCallback(() => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        setStreamingState(prev => ({ ...prev, isStreaming: false }));
    }, []);

    const sendStreamingMessage = useCallback(async (
        prompt: string,
        conversationId?: string
    ) => {
        // Cancel any existing stream
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }

        const controller = new AbortController();
        abortControllerRef.current = controller;

        // Reset state for new stream
        setStreamingState({
            isStreaming: true,
            plan: null,
            planVersion: 0,
            currentStepIndex: null,
            replans: 0,
            finalAnswer: null,
            error: null
        });

        try {
            const token = sessionStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/chat/stream`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    prompt,
                    conversationId,
                    temperature: 0.2
                }),
                signal: controller.signal
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ message: 'Stream request failed' }));
                throw new Error(errorData.message || `HTTP ${response.status}`);
            }

            if (!response.body) {
                throw new Error('No response body for streaming');
            }

            // Read the SSE stream
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });

                // Process complete SSE messages (separated by \n\n)
                const messages = buffer.split('\n\n');
                buffer = messages.pop() || ''; // Keep incomplete message in buffer

                for (const message of messages) {
                    const lines = message.split('\n');
                    for (const line of lines) {
                        if (line.startsWith('data: ')) {
                            const data = line.slice(6);

                            if (data === '[DONE]') {
                                setStreamingState(prev => ({ ...prev, isStreaming: false }));
                                return;
                            }

                            try {
                                const event = JSON.parse(data) as SSEEvent;
                                handleSSEEvent(event, setStreamingState, options);
                            } catch {
                                // Skip malformed JSON
                            }
                        }
                    }
                }
            }

            setStreamingState(prev => ({ ...prev, isStreaming: false }));

        } catch (error: any) {
            if (error.name === 'AbortError') {
                setStreamingState(prev => ({ ...prev, isStreaming: false }));
                return;
            }

            const errorMessage = error.message || 'Stream connection failed';
            setStreamingState(prev => ({
                ...prev,
                isStreaming: false,
                error: errorMessage
            }));
            options?.onError?.(errorMessage);
        } finally {
            abortControllerRef.current = null;
        }
    }, [options]);

    return {
        streamingState,
        sendStreamingMessage,
        cancelStream,
        isStreaming: streamingState.isStreaming
    };
}

/**
 * Processes a single SSE event and updates streaming state
 */
function handleSSEEvent(
    event: SSEEvent,
    setState: React.Dispatch<React.SetStateAction<StreamingState>>,
    options?: UseSSEChatOptions
): void {
    switch (event.type) {
        case 'plan_created':
            setState(prev => ({
                ...prev,
                plan: (event as any).plan.steps as PlanStep[],
                planVersion: prev.planVersion + 1,
                reasoning: (event as any).reasoning
            }));
            break;

        case 'step_started':
            setState(prev => {
                const plan = prev.plan ? [...prev.plan] : [];
                const stepIndex = (event as any).stepIndex as number;
                if (plan[stepIndex]) {
                    plan[stepIndex] = {
                        ...plan[stepIndex],
                        status: 'in_progress',
                        startedAt: new Date().toISOString()
                    };
                }
                return { ...prev, plan, currentStepIndex: stepIndex };
            });
            break;

        case 'step_progress':
            // Could be used for more granular UI updates in the future
            break;

        case 'step_completed':
            setState(prev => {
                const plan = prev.plan ? [...prev.plan] : [];
                const stepIndex = (event as any).stepIndex as number;
                if (plan[stepIndex]) {
                    plan[stepIndex] = {
                        ...plan[stepIndex],
                        status: 'completed',
                        result: (event as any).summary,
                        completedAt: new Date().toISOString()
                    };
                }
                return { ...prev, plan, currentStepIndex: null };
            });
            break;

        case 'step_failed':
            setState(prev => {
                const plan = prev.plan ? [...prev.plan] : [];
                const stepIndex = (event as any).stepIndex as number;
                if (plan[stepIndex]) {
                    plan[stepIndex] = {
                        ...plan[stepIndex],
                        status: 'failed',
                        error: (event as any).error,
                        completedAt: new Date().toISOString()
                    };
                }
                return { ...prev, plan, currentStepIndex: null };
            });
            break;

        case 'replanning':
            setState(prev => ({
                ...prev,
                plan: (event as any).newPlan.steps as PlanStep[],
                planVersion: (event as any).planVersion,
                replans: prev.replans + 1
            }));
            break;

        case 'synthesizing':
            setState(prev => ({ ...prev, currentStepIndex: null }));
            break;

        case 'complete': {
            const completeEvent = event as any;
            setState(prev => ({
                ...prev,
                isStreaming: false,
                finalAnswer: completeEvent.answer,
                metadata: completeEvent.metadata
            }));
            options?.onComplete?.(completeEvent.answer, completeEvent.metadata);
            break;
        }

        case 'error':
            setState(prev => ({
                ...prev,
                isStreaming: false,
                error: (event as any).message
            }));
            options?.onError?.((event as any).message);
            break;

        case 'heartbeat':
            // No UI update needed
            break;
    }
}
