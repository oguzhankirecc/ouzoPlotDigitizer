import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { exportFileName } from '../core/export';
import { hasWork } from '../core/project';
import { parseProject, ProjectFileError, serializeProject } from '../core/projectFile';
import { currentProject, isDirty, useApp, useAppStore } from '../state/store';
import { CloseDialog } from './CloseDialog';
import { downloadText } from './download';
import { ExportDialog } from './ExportDialog';

/** Top-bar buttons: save the project, open a project, export the data, close the image. */
export function FileMenu() {
  const { t } = useTranslation();
  const store = useAppStore();
  const hasImage = useApp(s => s.decoded !== null);
  const input = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [closing, setClosing] = useState(false);

  const save = () => {
    const p = currentProject(store.getState());
    downloadText(exportFileName(p.image?.name ?? null, 'ouzoplot.json'), serializeProject(p), 'application/json');
    store.getState().markSaved();
  };
  const close = () => {
    if (isDirty(store.getState())) setClosing(true);
    else store.getState().closeImage();
  };
  const openFile = async (file: File) => {
    const s = store.getState();
    let project;
    try {
      project = parseProject(await file.text());
    } catch (e) {
      s.setError(e instanceof ProjectFileError && e.message.includes('newer version') ? 'error.newerProject' : 'error.badProject');
      return;
    }
    if (hasWork(store.getState().history.present) && !window.confirm(t('confirm.replaceWork'))) return;
    await store.getState().loadProject(project);
  };

  return (
    <>
      <button type="button" disabled={!hasImage} onClick={save}>{t('file.save')}</button>
      <button type="button" onClick={() => input.current?.click()}>{t('file.open')}</button>
      <button type="button" data-tour="file" disabled={!hasImage} onClick={() => setExporting(true)}>{t('file.export')}</button>
      <button type="button" data-tour="close" disabled={!hasImage} onClick={close}>{t('file.close')}</button>
      <input
        ref={input}
        data-testid="project-input"
        type="file"
        accept=".json,application/json"
        hidden
        onChange={e => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void openFile(f);
        }}
      />
      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
      {closing && (
        <CloseDialog
          onSave={() => { save(); setClosing(false); store.getState().closeImage(); }}
          onDiscard={() => { setClosing(false); store.getState().closeImage(); }}
          onCancel={() => setClosing(false)}
        />
      )}
    </>
  );
}
