export interface PdfTextItem {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfTextPage {
  page: number;
  width: number;
  height: number;
  items: PdfTextItem[];
}

export interface PdfTextRow {
  y: number;
  items: PdfTextItem[];
}
