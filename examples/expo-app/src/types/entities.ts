/** Public shape of a quote — APIs expose `uuid`, never the internal `id`. */
export interface Quote {
  uuid: string;
  text: string;
  author: string;
  favorited: boolean;
}
