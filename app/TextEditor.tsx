"use client"

import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { Schema, DOMParser, DOMSerializer } from 'prosemirror-model';
import { schema } from 'prosemirror-schema-basic';
import { addListNodes } from 'prosemirror-schema-list';
import { undo, redo, history } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { baseKeymap } from 'prosemirror-commands';
import './ProsemirrorEditor.css';
import { useMachine } from '@xstate/react';
import { continueWritingMachine } from './stateMachine';
import { fromPromise } from 'xstate';

const mySchema = new Schema({
  nodes: addListNodes(schema.spec.nodes, 'paragraph block*', 'block'),
  marks: schema.spec.marks
});

interface ProsemirrorEditorProps {
  initialContent?: string;
  onContentChange?: (content: string) => void;
  placeholder?: string;
}

const ProsemirrorEditor = ({
  initialContent = '',
  onContentChange,
  placeholder = 'Start writing...'
}: ProsemirrorEditorProps) => {

  const [editorView, setEditorView] = useState<EditorView | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  const [state, send] = useMachine(
    continueWritingMachine.provide({
      actors: {
        fetchCompletion: fromPromise(async ({ input }: { input: { currentContent: string } }) => {
          const res = await fetch("/api/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: input.currentContent }),
          });

          if (!res.ok) {
            const errorData = await res.json().catch(() => ({ error: 'Unknown error' }));
            throw new Error(errorData.error || 'Failed to generate completion');
          }

          const data = await res.json();
          if (data.error) throw new Error(data.error);
          return data.completion;
        }),
      },
    })
  );


  useEffect(() => {
  if (state.matches('updatingEditor') && state.context.completion && editorView) {
    const { state: editorState, dispatch } = editorView;
    const tr = editorState.tr;

    const cursorPos = editorState.selection.from;

    const temp = document.createElement('div');
    temp.innerHTML = state.context.completion;
    const inlineText = temp.innerText || temp.textContent || "";

    tr.insertText(inlineText, cursorPos);

    dispatch(tr);

    if (onContentChange) {
      onContentChange(getHTMLFromState(editorView.state));
    }

    send({ type: 'DONE' });
  }
}, [state, editorView, onContentChange, send]);

  // Initialize editor
  useEffect(() => {
    if (!editorRef.current) return;

    const temp = document.createElement('div');
    temp.innerHTML = initialContent || `<p></p>`;

    const view = new EditorView(editorRef.current, {
      state: EditorState.create({
        doc: DOMParser.fromSchema(mySchema).parse(temp),
        plugins: [
          history(),
          keymap({ "Mod-z": undo, "Mod-y": redo, "Mod-Shift-z": redo }),
          keymap(baseKeymap),
        ]
      }),
      dispatchTransaction: (transaction) => {
        const newState = view.state.apply(transaction);
        view.updateState(newState);

        if (transaction.docChanged && onContentChange) {
          onContentChange(getHTMLFromState(newState));
        }
      }
    });

    setEditorView(view);

    return () => view.destroy();
  }, []);

  const getHTMLFromState = (state: EditorState) => {
    const fragment = DOMSerializer.fromSchema(mySchema).serializeFragment(state.doc.content);
    const temp = document.createElement('div');
    temp.appendChild(fragment);
    return temp.innerHTML;
  };


  const getCurrentContent = () => editorView ? getHTMLFromState(editorView.state) : '';

  // Expose content fetch to parent
  useImperativeHandle(
    useRef({ getCurrentContent }),
    () => ({ getCurrentContent })
  );
  return (
    <div className="prosemirror-container">
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        padding: '12px 16px',
        borderBottom: '1px solid #e5e7eb',
        backgroundColor: '#f9fafb'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {state.matches('failure') && (
            <div style={{
              color: '#dc2626',
              fontSize: '14px',
              padding: '6px 12px',
              backgroundColor: '#fee2e2',
              borderRadius: '6px',
              fontWeight: '500'
            }}>
              Error: {state.context.error}
            </div>
          )}
          <button
            onClick={() => send({ type: 'CONTINUE_CLICKED', currentContent: getCurrentContent() })}
            disabled={state.matches('fetching')}
            style={{
              padding: '8px 16px',
              backgroundColor: state.matches('fetching') ? '#93c5fd' : '#2563eb',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '14px',
              fontWeight: '500',
              cursor: state.matches('fetching') ? 'not-allowed' : 'pointer',
              transition: 'background-color 0.2s',
              whiteSpace: 'nowrap'
            }}
          >
            {state.matches('fetching') ? 'Generating...' : 'Continue Writing'}
          </button>
        </div>
      </div>

      <div className="prosemirror-editor">
        <div ref={editorRef} data-placeholder={placeholder} />
      </div>
    </div>
  );
};

export default ProsemirrorEditor;
