// True only when the phone itself reports that it has no connection.
export async function isPhoneOffline() {
  try {
    // Loaded here so an installed build made before this package was added keeps working.
    const { getNetworkStateAsync } = require('expo-network');
    return (await getNetworkStateAsync()).isConnected === false;
  } catch {
    return false;
  }
}
