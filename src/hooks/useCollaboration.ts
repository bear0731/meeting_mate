import { useState, useEffect, useRef, useCallback } from 'react';
import Peer from 'peerjs';

export interface ChatMessage {
    senderId: string;
    senderName: string;
    text: string;
    timestamp: number;
}

export interface Participant {
    id: string;
    name: string;
    email?: string;
}

interface CollaborationHook {
    myId: string | null;
    connections: any[];
    messages: ChatMessage[];
    participants: Participant[];
    connectToPeer: (peerId: string) => void;
    broadcastMessage: (text: string) => void;
    isHost: boolean;
    error: string | null;
}

export const useCollaboration = (initialName: string = 'User', initialEmail: string = ''): CollaborationHook => {
    const [myId, setMyId] = useState<string | null>(null);
    const [connections, setConnections] = useState<any[]>([]);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [participants, setParticipants] = useState<Participant[]>([]);
    const [error, setError] = useState<string | null>(null);
    const peerRef = useRef<Peer | null>(null);
    const [isHost, setIsHost] = useState(false);

    // Initialize Peer
    useEffect(() => {
        console.log('Initializing PeerJS...');

        // Try to recover ID from storage
        const storedId = localStorage.getItem('meeting-mate-peer-id');
        let peer: Peer;

        if (storedId) {
            console.log('Attempting to restore Peer ID:', storedId);
            peer = new Peer(storedId, {
                config: {
                    iceServers: [
                        { urls: 'stun:stun.l.google.com:19302' },
                        { urls: 'stun:global.stun.twilio.com:3478' }
                    ]
                }
            });
        } else {
            peer = new Peer({
                config: {
                    iceServers: [
                        { urls: 'stun:stun.l.google.com:19302' },
                        { urls: 'stun:global.stun.twilio.com:3478' }
                    ]
                }
            });
        }

        peer.on('open', (id) => {
            console.log('PeerJS connected with ID:', id);
            setMyId(id);
            localStorage.setItem('meeting-mate-peer-id', id);
            setIsHost(true);
            // Add self to participants
            setParticipants([{ id, name: initialName, email: initialEmail }]);
        });

        peer.on('connection', (conn) => {
            console.log('Incoming connection from:', conn.peer);
            handleConnection(conn);
        });

        peer.on('error', (err: any) => {
            console.error('PeerJS error:', err);

            // If ID is taken (e.g. tab still open or server hasn't cleared it yet), 
            // try again with a random ID
            if (err.type === 'unavailable-id') {
                console.warn('Peer ID unavailable, falling back to random ID');
                localStorage.removeItem('meeting-mate-peer-id');
                // We need to recreate the peer, but we can't easily do it in this closure without recursion or state.
                // Simpler hack: reload the page or just let the user know.
                // Better: Set a state to trigger re-initialization? 
                // For now, let's just clear storage and let the user refresh, or handle it by setting error.
                setError('ID unavailable. Please refresh the page to get a new ID.');
            } else {
                setError(err.message || 'PeerJS Error');
            }
        });

        peer.on('disconnected', () => {
            console.warn('PeerJS disconnected from signaling server');
            // Auto-reconnect
            try {
                peer.reconnect();
            } catch (e) {
                console.error('Failed to reconnect:', e);
            }
        });

        peer.on('close', () => {
            console.warn('PeerJS closed');
        });

        peerRef.current = peer;

        return () => {
            console.log('Destroying PeerJS instance');
            peer.destroy();
        };
    }, [initialName, initialEmail]);

    const handleConnection = (conn: any) => {
        console.log('Setting up connection handlers for peer:', conn.peer);

        conn.on('open', () => {
            console.log('Connection established with peer:', conn.peer);
            setConnections(prev => {
                console.log('Adding connection to state. Total connections:', prev.length + 1);
                return [...prev, conn];
            });

            // Send our info to the new peer
            if (myId) {
                conn.send({
                    type: 'USER_INFO',
                    payload: {
                        id: myId,
                        name: initialName,
                        email: initialEmail
                    }
                });
            }
        });

        conn.on('data', (data: any) => {
            console.log('Received data from peer:', conn.peer, data);
            if (data.type === 'CHAT') {
                setMessages(prev => {
                    // Deduplicate based on timestamp + senderId
                    const exists = prev.some(m => m.timestamp === data.payload.timestamp && m.senderId === data.payload.senderId);
                    if (exists) return prev;
                    return [...prev, data.payload].sort((a, b) => a.timestamp - b.timestamp);
                });
            } else if (data.type === 'USER_INFO') {
                setParticipants(prev => {
                    const exists = prev.some(p => p.id === data.payload.id);
                    if (exists) return prev;
                    return [...prev, data.payload];
                });
            }
        });

        conn.on('close', () => {
            console.warn('Connection closed with peer:', conn.peer);
            setConnections(prev => prev.filter(c => c.peer !== conn.peer));
            setParticipants(prev => prev.filter(p => p.id !== conn.peer && p.id !== myId)); // Keep self
        });

        conn.on('error', (err: any) => {
            console.error('Connection error with peer:', conn.peer, err);
        });
    };

    const connectToPeer = useCallback((peerId: string) => {
        console.log('Attempting to connect to peer:', peerId);
        if (!peerRef.current) {
            console.error('PeerJS instance not ready');
            return;
        }
        if (peerId === myId) {
            console.warn('Cannot connect to self');
            return;
        }

        // Check if disconnected and try to reconnect
        if (peerRef.current.disconnected) {
            console.log('Peer disconnected, attempting to reconnect before connecting to peer...');
            peerRef.current.reconnect();
            // We might need to wait a bit for reconnection, but PeerJS usually queues operations.
            // If not, we might need a retry mechanism.
        }

        try {
            const conn = peerRef.current.connect(peerId);
            if (!conn) {
                console.error('PeerJS connect returned null');
                return;
            }
            console.log('Connection object created:', conn);
            handleConnection(conn);
            setIsHost(false); // If I connect to someone, I am a guest
        } catch (e) {
            console.error('Exception during connectToPeer:', e);
        }
    }, [myId]);

    const broadcastMessage = useCallback((text: string) => {
        if (!myId) return;

        const message: ChatMessage = {
            senderId: myId,
            senderName: initialName,
            text,
            timestamp: Date.now()
        };

        // Add to local
        setMessages(prev => [...prev, message]);

        // Send to all connections
        console.log(`Broadcasting message to ${connections.length} connections`);
        connections.forEach(conn => {
            if (conn.open) {
                console.log('Sending to:', conn.peer);
                conn.send({
                    type: 'CHAT',
                    payload: message
                });
            } else {
                console.warn('Connection not open for peer:', conn.peer);
            }
        });
    }, [myId, connections, initialName]);

    return {
        myId,
        connections,
        messages,
        participants,
        connectToPeer,
        broadcastMessage,
        isHost,
        error
    };
};
