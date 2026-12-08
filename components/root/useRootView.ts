'use client';
import {useSyncExternalStore} from 'react';
import {rootViewSnapshot,subscribeRootView,type RootView} from '@/lib/rootViewState';/* not lib/rootView: its boot script pulls the game's playSession (asset-stable2) */

/** 'landing' | 'game' (lib/rootView.ts), or null while hydrating the prerendered `/` (both screens are in its HTML then). */
export function useRootView():RootView|null{return useSyncExternalStore(subscribeRootView,rootViewSnapshot,()=>null);}
