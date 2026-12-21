import { useExportMenu } from './export-menu/use-export-menu';

export const ExportButton = () => {
  const { onExport } = useExportMenu();

  return <button onClick={onExport}>Export</button>;
};
