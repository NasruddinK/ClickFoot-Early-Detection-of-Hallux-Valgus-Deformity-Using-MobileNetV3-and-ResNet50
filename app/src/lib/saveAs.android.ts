import { File } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';

/**
 * Android: opens the system "Save as" screen (Downloads, Drive, SD card…) with the file name filled in,
 * then writes the file to the place the user picked. Needs no storage permission.
 */
export async function saveAs(sourceUri: string, fileName: string, mimeType: string): Promise<'saved' | 'cancelled' | 'unavailable'> {
  let result: IntentLauncher.IntentLauncherResult;
  try {
    result = await IntentLauncher.startActivityAsync('android.intent.action.CREATE_DOCUMENT', {
      type: mimeType,
      category: 'android.intent.category.OPENABLE',
      extra: { 'android.intent.extra.TITLE': fileName },
    });
  } catch {
    return 'unavailable'; // no file manager on this device
  }
  if (result.resultCode !== IntentLauncher.ResultCode.Success || !result.data) return 'cancelled';
  await new File(result.data).write(await new File(sourceUri).bytes());
  return 'saved';
}
