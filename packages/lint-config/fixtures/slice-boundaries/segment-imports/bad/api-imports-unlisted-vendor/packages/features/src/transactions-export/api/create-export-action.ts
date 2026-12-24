import 'server-only';
import axios from 'axios';

export const createExportAction = () => async (url: string) => axios.get(url);
