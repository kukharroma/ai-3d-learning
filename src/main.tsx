import 'katex/dist/katex.min.css';
import './index.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { LANG } from './i18n/lang';
import { restoreView } from './i18n/switch';

document.documentElement.lang = LANG;
restoreView();
createRoot(document.getElementById('root')!).render(<App />);
