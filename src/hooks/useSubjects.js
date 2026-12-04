// src/hooks/useSubjects.js
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
    DEFAULT_FOLDER_ID,
    DEFAULT_SUBJECT_GROUPS,
    generateId,
    saveSubjects,
    SUBJECT_COLOR_PALETTE,
    subscribeToSubjects,
} from '@services/userdb';
import { sanitizeName } from '@/utils/sanitize';
import { UserDataContext } from '@/hooks/userDataContext';

/**
 * Subscribe to and mutate hierarchical subjects at users/{uid}/tabs/subjects.
 * Shares the parent UserDataProvider listener when available, or subscribes standalone.
 */
export function useSubjects(uidOverride) {
    const context = useContext(UserDataContext);
    const resolvedUid = uidOverride !== undefined ? uidOverride : context?.uid || null;
    const canUseContext = Boolean(context && resolvedUid && context.uid === resolvedUid);

    const [localState, setLocalState] = useState({
        uid: null,
        data: DEFAULT_SUBJECT_GROUPS,
        error: null,
    });

    useEffect(() => {
        if (canUseContext || !resolvedUid) return undefined;

        const unsubscribe = subscribeToSubjects(
            resolvedUid,
            (nextGroups) => {
                setLocalState({ uid: resolvedUid, data: nextGroups, error: null });
            },
            (error) => {
                setLocalState((prev) => ({ ...prev, uid: resolvedUid, error }));
            }
        );

        return () => unsubscribe();
    }, [canUseContext, resolvedUid]);

    const groups = canUseContext
        ? context.subjectsGroups
        : resolvedUid && localState.uid === resolvedUid
          ? localState.data
          : DEFAULT_SUBJECT_GROUPS;

    const groupsRef = useRef(groups);
    useEffect(() => {
        groupsRef.current = groups;
    }, [groups]);

    const loading = canUseContext
        ? context.subjectsLoading
        : Boolean(resolvedUid) && localState.uid !== resolvedUid && !localState.error;

    const error = canUseContext
        ? context.subjectsError
        : resolvedUid && localState.uid === resolvedUid
          ? localState.error
          : null;

    const allSubjects = useMemo(
        () =>
            groups.flatMap((group) =>
                (group.subjects || []).map((subject) => ({
                    ...subject,
                    groupId: group.id,
                    groupName: group.name,
                }))
            ),
        [groups]
    );

    const getSubjectById = useCallback(
        (subjectId) => {
            if (!subjectId) return null;
            return allSubjects.find((s) => s.id === subjectId) || null;
        },
        [allSubjects]
    );

    const persistGroups = useCallback(
        async (nextGroups) => {
            if (!resolvedUid) return { ok: false, error: 'Not signed in.' };
            const prevGroups = groupsRef.current;
            groupsRef.current = nextGroups;
            try {
                const saved = await saveSubjects(resolvedUid, nextGroups);
                return { ok: true, groups: saved };
            } catch (err) {
                groupsRef.current = prevGroups;
                return { ok: false, error: err?.message || 'Failed to save subjects.' };
            }
        },
        [resolvedUid]
    );

    const createFolder = useCallback(
        async (rawName) => {
            const current = groupsRef.current;
            const name = sanitizeName(rawName, 32);
            if (!name) return { ok: false, error: 'Folder name cannot be empty.' };

            const duplicate = current.some(
                (g) => g.name.toLowerCase() === name.toLowerCase()
            );
            if (duplicate) {
                return { ok: false, error: 'A folder with this name already exists.' };
            }

            const newFolder = {
                id: generateId('group'),
                name,
                isDeletable: true,
                subjects: [],
            };

            const res = await persistGroups([...current, newFolder]);
            return res.ok ? { ok: true, folder: newFolder } : res;
        },
        [persistGroups]
    );

    const renameFolder = useCallback(
        async (folderId, rawName) => {
            const current = groupsRef.current;
            const target = current.find((g) => g.id === folderId);
            if (!target) return { ok: false, error: 'Folder not found.' };
            if (!target.isDeletable || target.id === DEFAULT_FOLDER_ID) {
                return { ok: false, error: 'The General folder cannot be renamed.' };
            }

            const name = sanitizeName(rawName, 32);
            if (!name) return { ok: false, error: 'Folder name cannot be empty.' };

            const duplicate = current.some(
                (g) => g.id !== folderId && g.name.toLowerCase() === name.toLowerCase()
            );
            if (duplicate) {
                return { ok: false, error: 'A folder with this name already exists.' };
            }

            const nextGroups = current.map((g) =>
                g.id === folderId ? { ...g, name } : g
            );
            return persistGroups(nextGroups);
        },
        [persistGroups]
    );

    const deleteFolder = useCallback(
        async (folderId) => {
            const current = groupsRef.current;
            const target = current.find((g) => g.id === folderId);
            if (!target) return { ok: false, error: 'Folder not found.' };
            if (!target.isDeletable || target.id === DEFAULT_FOLDER_ID) {
                return { ok: false, error: 'The General folder cannot be deleted.' };
            }

            const nextGroups = current.filter((g) => g.id !== folderId);
            return persistGroups(nextGroups);
        },
        [persistGroups]
    );

    const addSubject = useCallback(
        async (folderId, { name: rawName, color } = {}) => {
            const current = groupsRef.current;
            const targetFolderId = folderId || DEFAULT_FOLDER_ID;
            const targetFolder = current.find((g) => g.id === targetFolderId);
            if (!targetFolder) return { ok: false, error: 'Target folder not found.' };

            const name = sanitizeName(rawName, 32);
            if (!name) return { ok: false, error: 'Subject name cannot be empty.' };

            const duplicate = current.some((g) =>
                (g.subjects || []).some((s) => s.name.toLowerCase() === name.toLowerCase())
            );
            if (duplicate) {
                return { ok: false, error: 'A subject with this name already exists.' };
            }

            const newSubject = {
                id: generateId('subj'),
                name,
                color: color || SUBJECT_COLOR_PALETTE[0],
            };

            const nextGroups = current.map((g) =>
                g.id === targetFolderId
                    ? { ...g, subjects: [...(g.subjects || []), newSubject] }
                    : g
            );

            const res = await persistGroups(nextGroups);
            return res.ok ? { ok: true, subject: newSubject } : res;
        },
        [persistGroups]
    );

    const updateSubject = useCallback(
        async (folderId, subjectId, { name: rawName, color, targetFolderId } = {}) => {
            const current = groupsRef.current;
            const sourceFolder = current.find((g) => g.id === folderId);
            if (!sourceFolder) return { ok: false, error: 'Folder not found.' };

            const existing = (sourceFolder.subjects || []).find((s) => s.id === subjectId);
            if (!existing) return { ok: false, error: 'Subject not found.' };

            const name = rawName !== undefined ? sanitizeName(rawName, 32) : existing.name;
            if (!name) return { ok: false, error: 'Subject name cannot be empty.' };

            const duplicate = current.some((g) =>
                (g.subjects || []).some(
                    (s) => s.id !== subjectId && s.name.toLowerCase() === name.toLowerCase()
                )
            );
            if (duplicate) {
                return { ok: false, error: 'A subject with this name already exists.' };
            }

            const updatedSubject = {
                ...existing,
                name,
                color: color || existing.color,
            };

            const destinationId = targetFolderId || folderId;
            if (destinationId === folderId) {
                const nextGroups = current.map((g) =>
                    g.id === folderId
                        ? {
                              ...g,
                              subjects: (g.subjects || []).map((s) =>
                                  s.id === subjectId ? updatedSubject : s
                              ),
                          }
                        : g
                );
                return persistGroups(nextGroups);
            }

            const destFolder = current.find((g) => g.id === destinationId);
            if (!destFolder) return { ok: false, error: 'Destination folder not found.' };

            const nextGroups = current.map((g) => {
                if (g.id === folderId) {
                    return {
                        ...g,
                        subjects: (g.subjects || []).filter((s) => s.id !== subjectId),
                    };
                }
                if (g.id === destinationId) {
                    return {
                        ...g,
                        subjects: [...(g.subjects || []), updatedSubject],
                    };
                }
                return g;
            });

            return persistGroups(nextGroups);
        },
        [persistGroups]
    );

    const deleteSubject = useCallback(
        async (folderId, subjectId) => {
            const current = groupsRef.current;
            const nextGroups = current.map((g) =>
                g.id === folderId
                    ? {
                          ...g,
                          subjects: (g.subjects || []).filter((s) => s.id !== subjectId),
                      }
                    : g
            );
            return persistGroups(nextGroups);
        },
        [persistGroups]
    );

    return {
        groups,
        allSubjects,
        getSubjectById,
        loading,
        error,
        createFolder,
        renameFolder,
        deleteFolder,
        addSubject,
        updateSubject,
        deleteSubject,
    };
}
