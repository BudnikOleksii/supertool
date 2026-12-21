import { downloadBlob } from './download-blob';

export const useExportMenu = () => ({ onExport: () => downloadBlob(new Blob()) });
