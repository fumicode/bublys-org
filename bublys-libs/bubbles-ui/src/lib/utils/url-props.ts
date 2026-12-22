/**
 * data-url属性を付与するためのユーティリティ関数
 * リンクバブルを表示する際に同じURLの場所を特定するために使用
 */
export const urlProps = (url: string) => ({ 'data-url': url });

/**
 * 名乗るだけで、押しても何も開かない場所の URL（勤務表のセルなど）。
 * 右クリックでコメントは付けられるが、押したときにバブルのフォーカスは奪わない
 * （`OPENING_URL_SELECTOR` の注）。
 */
export const addressOnlyUrlProps = (url: string) => ({
  'data-url': url,
  'data-url-address-only': '',
});
