import { showGlobalNotice } from '../../../shared/stores/global-error-toast.store';
import * as Clipboard from 'expo-clipboard';
import { useDeleteQuote } from './useDeleteQuote';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { usePathname, useRouter } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Platform, Share } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '../../auth';
import { safetyApiV1 } from '../../../core/api/v1/safety.api';
import { userApiV1 } from '../../../core/api/v1/user.api';
import { ReportSheet, type ReportReason, type ReportTarget } from '../../../shared/components/ReportSheet';
import { useToggleSave } from '../../collections';
import { LoginPromptCard } from '../components/LoginPromptCard';
import { QuoteOverflowSheet } from '../components/QuoteOverflowSheet';
import { ReactionPickerSheet } from '../../reactions';
import { RequoteChoiceSheet } from '../components/RequoteChoiceSheet';
import { useCurrentIdentity } from '../../profile/public';
import type { QuoteCreator, QuoteHandlers, QuoteItem } from '../types/feed.types';

type ReportRequest = { username: string; reason?: string };
type NavigatorWithShare = Navigator & {
  share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
};

function quoteShareUrl(quote: QuoteItem) {
  const baseUrl = (process.env.EXPO_PUBLIC_SOCIAL_SHARE_URL ?? 'https://qotes.com').replace(/\/+$/, '');
  return `${baseUrl}/quote/${encodeURIComponent(quote._id)}`;
}

async function shareQuote(quote: QuoteItem) {
  const text = `“${quote.text}”\n— ${quote.author}`;
  const url = quoteShareUrl(quote);

  if (Platform.OS === 'web') {
    const share = typeof navigator === 'undefined' ? undefined : (navigator as NavigatorWithShare).share;
    if (share) {
      try {
        await share.call(navigator, { title: 'Share quote', text, url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return;
        throw error;
      }
    }

    await Clipboard.setStringAsync(`${text}\n\n${url}`);
    showGlobalNotice('The quote and link were copied to your clipboard.');
    return;
  }

  await Share.share({ title: 'Share quote', message: `${text}\n\n${url}` });
}

/**
 * Default behaviour for every surface that lists quotes: React opens the reaction picker, Requote opens the
 * choice sheet, overflow actions are handled here, tapping a quote opens its detail, tapping a name opens the profile.
 * Render `sheets` once somewhere inside the screen.
 */
export function useQuoteInteractions(): { handlers: QuoteHandlers; sheets: ReactNode } {
  const router = useRouter();
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const [deleteTarget, setDeleteTarget] = useState<QuoteItem | null>(null);
  const deletion = useDeleteQuote((id) => {
    setDeleteTarget(null);
    if (pathname === `/quote/${id}`) {
      if (router.canGoBack()) router.back(); else router.replace("/(tabs)");
    }
  });
  const { token } = useAuth();
  const { identity, isLoading: isIdentityLoading } = useCurrentIdentity();
  const [reactingId, setReactingId] = useState<string | null>(null);
  const [requoting, setRequoting] = useState<QuoteItem | null>(null);
  const [overflowQuote, setOverflowQuote] = useState<QuoteItem | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [authPromptAction, setAuthPromptAction] = useState<string | null>(null);
  const toggleSave = useToggleSave();
  const isOwnQuote =
    !overflowQuote || !token
      ? false
      : isIdentityLoading
        ? null
        : Boolean(
            identity &&
              (identity.userId === overflowQuote.creator._id ||
                identity.username.toLowerCase() === overflowQuote.creator.username.toLowerCase()),
          );

  const saveNotInterested = useMutation({
    mutationFn: (quote: QuoteItem) =>
      userApiV1.saveNotInterested({ type: 'user', targetId: quote.creator._id }),
    onSuccess: (_result, quote) => {
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      void queryClient.invalidateQueries({ queryKey: ['safety'] });
      showGlobalNotice(`We’ll show you fewer quotes from @${quote.creator.username}.`);
    },
  });
  const reportUser = useMutation({
    mutationFn: (request: ReportRequest) => safetyApiV1.reportUser(request),
    onSuccess: (_result, { username }) => {
      showGlobalNotice(`Thanks. We’ll review your report about @${username}.`);
    },
  });

  const onPressReact = useCallback((quote: QuoteItem) => {
    if (!token) setAuthPromptAction('react to quotes'); else setReactingId(quote._id);
  }, [token]);
  const onPressRepost = useCallback((quote: QuoteItem) => setRequoting(quote), []);
  const onToggleSave = useCallback(
    (quote: QuoteItem, nextSaved: boolean) => {
      if (!token) {
        setAuthPromptAction('save quotes');
        return;
      }
      toggleSave.mutate({ quote, nextSaved });
    },
    [token, toggleSave],
  );
  const onPressMore = useCallback((quote: QuoteItem) => setOverflowQuote(quote), []);
  const onEdit = useCallback(
    (quote: QuoteItem) => {
      setOverflowQuote(null);
      router.push(`/compose?mode=edit&quoteId=${encodeURIComponent(quote._id)}`);
    },
    [router],
  );
  const onPressQuote = useCallback((quote: QuoteItem) => router.push(`/quote/${quote._id}`), [router]);
  const onPressUser = useCallback(
    (creator: QuoteCreator) => {
      if (creator.username && creator.username !== 'unknown') router.push(`/u/${creator.username}`);
    },
    [router],
  );
  const onNotInterested = useCallback(
    async (quote: QuoteItem) => {
      if (!token) {
        setAuthPromptAction('mark quotes as not interested');
        setOverflowQuote(null);
        return;
      }
      await saveNotInterested.mutateAsync(quote);
    },
    [saveNotInterested.mutateAsync, token],
  );
  const onReportQuote = useCallback((quote: QuoteItem) => {
    setReportTarget({ targetType: 'quote', targetId: quote._id, label: 'this quote' });
  }, []);
  const onSubmitQuoteReport = useCallback(
    async (reason?: ReportReason) => {
      if (!reportTarget) return;
      await safetyApiV1.reportContent({
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        ...(reason ? { reason } : {}),
      });
    },
    [reportTarget],
  );
  const onReport = useCallback(
    async (quote: QuoteItem, reason?: string) => {
      await reportUser.mutateAsync({
        username: quote.creator.username,
        ...(reason ? { reason } : {}),
      });
    },
    [reportUser.mutateAsync],
  );
  const onShare = useCallback((quote: QuoteItem) => shareQuote(quote), []);
  const onCopyLink = useCallback(async (quote: QuoteItem) => {
    await Clipboard.setStringAsync(quoteShareUrl(quote));
    showGlobalNotice('The quote link was copied to your clipboard.');
  }, []);

  const handlers = useMemo<QuoteHandlers>(
    () => ({ onPressReact, onPressRepost, onToggleSave, onPressMore, onPressQuote, onPressUser }),
    [onPressMore, onPressReact, onPressRepost, onToggleSave, onPressQuote, onPressUser],
  );

  const sheets = (
    <>
      <ConfirmDialog visible={deleteTarget !== null} title="Delete this quote?" message="This can't be undone."
        confirmLabel="Delete" destructive loading={deletion.isPending} errorMessage={deletion.error?.message}
        onCancel={() => { if (!deletion.isPending) setDeleteTarget(null); }}
        onConfirm={() => { if (deleteTarget) deletion.mutate(deleteTarget); }} />
      <ReactionPickerSheet quoteId={reactingId} onClose={() => setReactingId(null)} />
      <RequoteChoiceSheet quote={requoting} onClose={() => setRequoting(null)} />
      <QuoteOverflowSheet
        quote={overflowQuote}
        isOwnQuote={isOwnQuote}
        onClose={() => setOverflowQuote(null)}
        onEdit={onEdit}
        onDelete={(quote) => { setOverflowQuote(null); deletion.reset(); setDeleteTarget(quote); }}
        onShare={onShare}
        onCopyLink={onCopyLink}
        onNotInterested={onNotInterested}
        onReportQuote={onReportQuote}
        onReport={onReport}
      />
      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} onSubmit={onSubmitQuoteReport} />
      <LoginPromptCard
        visible={authPromptAction !== null}
        action={authPromptAction ?? 'react'}
        onDismiss={() => setAuthPromptAction(null)}
        onSignIn={() => {
          setAuthPromptAction(null);
          router.push('/auth');
        }}
        onSignUp={() => {
          setAuthPromptAction(null);
          router.push('/auth?mode=signup');
        }}
      />
    </>
  );

  return { handlers, sheets };
}
