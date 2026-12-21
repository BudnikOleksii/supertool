import { EXPORT_FORMAT_LIST } from '../model/export-format';
import { useExportMenu } from './export-menu/use-export-menu';

export const ExportMenu = () => {
  const { onExport } = useExportMenu();

  return <button onClick={onExport}>{EXPORT_FORMAT_LIST.join(', ')}</button>;
};
