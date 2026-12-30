export const LIZHANG_RELEASE = Object.freeze({
  versionName: '1.0.1',
  versionCode: 26,
  minAndroidVersion: '8.0',
  downloadLabel: 'work.modal.downloadAndroid',
  downloadUrl: 'https://github.com/Songbreezegit/LizhangApp/releases/download/v1.0.1/LiZhang-v1.0.1-26-release.apk',
});

const STILLDUE_RELEASE = Object.freeze({
  downloadLabel: 'work.modal.downloadGooglePlay',
  downloadUrl: 'https://play.google.com/store/apps/details?id=com.stilldue.android',
});

// 后台项目使用 UUID，本地数据使用语义 ID；下载入口按稳定的 slug 匹配。
export function getProjectRelease(project: { slug: string } | null) {
  if (project?.slug === 'lizhang') return LIZHANG_RELEASE;
  if (project?.slug === 'stilldue') return STILLDUE_RELEASE;
}
