import * as Network from 'expo-network';
import { AppState } from 'react-native';
import { onlineManager } from '@tanstack/react-query';

/** Unknown connectivity is not proof that the device is offline. */
export function applyNetworkState(state: Network.NetworkState) {
  if (state.isConnected === undefined && state.isInternetReachable === undefined) return;
  onlineManager.setOnline(state.isConnected !== false && state.isInternetReachable !== false);
}

export function observeConnectivity() {
  let revision = 0;
  let disposed = false;
  const read = async () => {
    const current = ++revision;
    try {
      const state = await Network.getNetworkStateAsync();
      if (!disposed && revision === current) applyNetworkState(state);
    } catch {
      // A failed connectivity read cannot establish that the device is offline.
    }
  };
  const network = Network.addNetworkStateListener((state) => {
    revision++;
    if (!disposed) applyNetworkState(state);
  });
  const app = AppState.addEventListener('change', (state) => { if (state === 'active') void read(); });
  void read();
  return () => { disposed = true; network.remove(); app.remove(); };
}
