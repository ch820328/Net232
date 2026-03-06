import AsyncStorage from '@react-native-async-storage/async-storage';
import { generateUUID } from './uuid';

const USER_ID_KEY = 'NET232_DEVICE_USER_ID';

/**
 * Gets the persistent UUID for this device installation.
 * If one doesn't exist, it generates it and saves it.
 */
export async function getDeviceId(): Promise<string> {
    let id = await AsyncStorage.getItem(USER_ID_KEY);
    if (!id) {
        id = generateUUID();
        await AsyncStorage.setItem(USER_ID_KEY, id);
    }
    return id;
}
