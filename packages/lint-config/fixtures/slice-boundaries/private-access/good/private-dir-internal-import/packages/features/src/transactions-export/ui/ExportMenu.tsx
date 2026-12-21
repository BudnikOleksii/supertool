import { useExportMenu } from './export-menu/use-export-menu';

export const ExportMenu = () => {
  const { onExport } = useExportMenu();

  return <button onClick={onExport}>Export</button>;
};
