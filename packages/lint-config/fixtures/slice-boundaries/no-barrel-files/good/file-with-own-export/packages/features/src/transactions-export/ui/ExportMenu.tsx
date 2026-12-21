import { formatFileName } from './export-menu/format-file-name';

export { formatFileName };

export const ExportMenu = () => <span>{formatFileName('export')}</span>;
