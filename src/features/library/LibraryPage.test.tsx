import { IonApp, setupIonicReact } from '@ionic/react';
import { IonReactMemoryRouter } from '@ionic/react-router';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearSessionFiles } from '../../platform/files/sessionFileRegistry';
import type { DocumentPickerAdapter } from '../../platform/files/types';
import { BookReaderDatabase } from '../../platform/storage/db';
import { BookRepository } from '../../platform/storage/bookRepository';
import { createLibraryService } from './libraryService';
import { LibraryPage } from './LibraryPage';

setupIonicReact();
const encoder = new TextEncoder();

describe('LibraryPage integration', () => {
  let db: BookReaderDatabase;
  let repo: BookRepository;

  beforeEach(() => {
    clearSessionFiles();
    db = new BookReaderDatabase(
      `ebookreader-ui-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    );
    repo = new BookRepository(db);
  });

  afterEach(async () => {
    clearSessionFiles();
    await db.delete();
  });

  it('imports, renames, and removes a book entry without claiming to delete the original file', async () => {
    const file = new File(['%PDF-1.7\n'], 'Dune.pdf', {
      type: 'application/pdf',
    });
    const picker: DocumentPickerAdapter = {
      pickPdf: async () => ({
        status: 'picked',
        document: {
          name: 'Dune.pdf',
          mimeType: 'application/pdf',
          sizeBytes: file.size,
          reference: {
            kind: 'web-session-file',
            uri: 'session://dune-1',
            persisted: false,
          },
          readHeaderBytes: async () => encoder.encode('%PDF-1.7\n'),
          sessionFile: file,
        },
      }),
    };
    const service = createLibraryService(repo, picker);

    render(
      <IonApp>
        <IonReactMemoryRouter>
          <LibraryPage service={service} />
        </IonReactMemoryRouter>
      </IonApp>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Your shelf is empty' }),
    ).toBeInTheDocument();

    const importButtons = screen.getAllByRole('button', { name: /Import PDF/i });
    fireEvent.click(importButtons[0]!);

    expect(
      await screen.findByRole('heading', { name: 'Dune' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Rename Dune' }));
    const input = screen.getByLabelText('New display title for Dune');
    fireEvent.change(input, { target: { value: 'Dune (Illustrated)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByRole('heading', { name: 'Dune (Illustrated)' }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Dune (Illustrated) from library' }),
    );
    expect(
      screen.getByText(/original PDF file on this device will not be deleted/i),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remove entry' }));

    expect(
      await screen.findByRole('heading', { name: 'Your shelf is empty' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/original PDF file was not deleted/i),
    ).toBeInTheDocument();
  });
});
