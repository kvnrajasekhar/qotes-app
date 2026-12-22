import * as ImagePicker from 'expo-image-picker';

export type AvatarIssue = { kind: 'denied' | 'failed' | 'invalid'; message: string };
export type AvatarChoice = { kind: 'selected'; asset: ImagePicker.ImagePickerAsset } | { kind: 'cancelled' } | AvatarIssue;

export async function pickAvatar(): Promise<AvatarChoice> {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return { kind: 'cancelled' };
    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) return { kind: 'invalid', message: 'Choose a JPEG or PNG smaller than 5 MiB.' };
    if (asset.mimeType && !['image/jpeg', 'image/png'].includes(asset.mimeType)) return { kind: 'invalid', message: 'Choose a JPEG or PNG image.' };
    return { kind: 'selected', asset };
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    if (code === 'ERR_USER_REJECTED_PERMISSIONS' || code === 'ERR_MISSING_CAMERA_PERMISSION') {
      return { kind: 'denied', message: 'Photo access was denied. Photos are optional and used only for your profile avatar. Try again, or check photo access in device Settings.' };
    }
    return { kind: 'failed', message: 'Could not open the photo picker. Try again, or continue with your current avatar.' };
  }
}
