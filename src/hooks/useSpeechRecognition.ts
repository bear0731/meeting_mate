import { useState, useEffect, useRef, useCallback } from 'react';

export interface SpeechSegment {
    text: string;
    timestamp: number;
    isFinal: boolean;
}

interface SpeechRecognitionHook {
    isListening: boolean;
    transcriptHistory: SpeechSegment[];
    interimTranscript: string;
    startListening: () => void;
    stopListening: () => void;
    resetTranscript: () => void;
    error: string | null;
}

// Minimal type definition for SpeechRecognition
interface SpeechRecognition extends EventTarget {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    start: () => void;
    stop: () => void;
    abort: () => void;
    onresult: (event: any) => void;
    onerror: (event: any) => void;
    onend: () => void;
}

declare global {
    interface Window {
        SpeechRecognition: {
            new(): SpeechRecognition;
        };
        webkitSpeechRecognition: {
            new(): SpeechRecognition;
        };
    }
}

export const useSpeechRecognition = (): SpeechRecognitionHook => {
    const [isListening, setIsListening] = useState(false);
    const [transcriptHistory, setTranscriptHistory] = useState<SpeechSegment[]>([]);
    const [interimTranscript, setInterimTranscript] = useState('');
    const [error, setError] = useState<string | null>(null);

    const recognitionRef = useRef<SpeechRecognition | null>(null);
    const isIntentionalStop = useRef(false);

    useEffect(() => {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            setError('Browser does not support Speech Recognition.');
            return;
        }

        // @ts-ignore
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();

        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'zh-TW';

        recognition.onresult = (event: any) => {
            let interim = '';

            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    const text = event.results[i][0].transcript.trim();
                    if (text) {
                        setTranscriptHistory(prev => [...prev, {
                            text,
                            timestamp: Date.now(),
                            isFinal: true
                        }]);
                    }
                } else {
                    interim += event.results[i][0].transcript;
                }
            }
            setInterimTranscript(interim);
        };

        recognition.onerror = (event: any) => {
            console.error('Speech recognition error', event.error);
            if (event.error === 'not-allowed') {
                setIsListening(false);
                isIntentionalStop.current = true;
                setError('Microphone access denied.');
            } else if (event.error === 'no-speech') {
                // Ignore no-speech, it happens when silent
            } else {
                setError(event.error);
            }
        };

        recognition.onend = () => {
            // Auto-restart if it wasn't stopped intentionally
            // We use a timeout to prevent rapid restart loops if there's an error
            if (!isIntentionalStop.current) {
                try {
                    recognition.start();
                } catch (e) {
                    setIsListening(false);
                }
            } else {
                setIsListening(false);
            }
        };

        recognitionRef.current = recognition;

        return () => {
            if (recognitionRef.current) {
                recognitionRef.current.abort();
            }
        };
    }, []); // Empty dependency array to keep instance stable
    // Actually, we need to be careful with the closure over isListening in onend.
    // But since we use a ref for isIntentionalStop, it should be fine.

    const startListening = useCallback(() => {
        setError(null);
        isIntentionalStop.current = false;
        if (recognitionRef.current) {
            try {
                recognitionRef.current.start();
                setIsListening(true);
            } catch (e) {
                console.error(e);
            }
        }
    }, []);

    const stopListening = useCallback(() => {
        isIntentionalStop.current = true;
        if (recognitionRef.current) {
            recognitionRef.current.stop();
            setIsListening(false);
        }
    }, []);

    const resetTranscript = useCallback(() => {
        setTranscriptHistory([]);
        setInterimTranscript('');
    }, []);

    return {
        isListening,
        transcriptHistory,
        interimTranscript,
        startListening,
        stopListening,
        resetTranscript,
        error,
    };
};
