import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Bell, CheckCheck, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import {
  listOwnNotifications,
  markNotificationRead,
} from "@/services/membership";
import type { UserNotification } from "@/types/membership";
import { notificationPosition } from '@/utils/notificationPosition';

export function NotificationBell() {
  const navigate = useNavigate(),
    { session } = useAuth(),
    identity = session?.user.id;
  const [items, setItems] = useState<UserNotification[]>([]),
    [open, setOpen] = useState(false),
    [error, setError] = useState(""),
    [reading, setReading] = useState<string | null>(null);
  const [position, setPosition] = useState({
    left: 12,
    top: 60,
    width: 360,
    maxHeight: 400,
  });
  const button = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null),
    closeButton = useRef<HTMLButtonElement>(null),
    request = useRef(0);
  const id = useId();
  const currentIdentity = useRef(identity);
  currentIdentity.current = identity;
  const invalidate = useCallback(() => {
    request.current++;
  }, []);
  const load = useCallback(async () => {
    const token = ++request.current;
    if (!identity) {
      setItems([]);
      return;
    }
    try {
      const result = await listOwnNotifications(15);
      if (token === request.current && currentIdentity.current === identity) {
        setItems(result);
        setError("");
      }
    } catch {
      if (token === request.current && currentIdentity.current === identity)
        setError("Não foi possível carregar as notificações. Tente novamente.");
    }
  }, [identity]);
  useEffect(() => {
    setItems([]);
    setOpen(false);
    setError("");
    setReading(null);
    void load();
    const timer = window.setInterval(() => void load(), 60000);
    return () => {
      window.clearInterval(timer);
      invalidate();
    };
  }, [load, invalidate]);
  const place = useCallback(() => {
    const anchor = button.current?.getBoundingClientRect();
    if (!anchor) return;
    const viewport = window.visualViewport,
      left = viewport?.offsetLeft ?? 0,
      top = viewport?.offsetTop ?? 0,
      width = viewport?.width ?? window.innerWidth,
      height = viewport?.height ?? window.innerHeight;
    setPosition(notificationPosition(anchor, { left, top, width, height }));
  }, []);
  useLayoutEffect(() => {
    if (!open) return;
    place();
    closeButton.current?.focus({ preventScroll: true });
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
    };
  }, [open, place]);
  const close = useCallback(() => {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (
        e.target instanceof Node &&
        !panel.current?.contains(e.target) &&
        !button.current?.contains(e.target)
      )
        setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [open, close]);
  const unread = items.filter((item) => !item.lida_em).length;
  const openItem = async (item: UserNotification) => {
    if (reading) return;
    setReading(item.id);
    const user = identity;
    try {
      if (!item.lida_em) {
        await markNotificationRead(item.id);
        if (currentIdentity.current !== user) return;
        await load();
      }
      if (currentIdentity.current !== user) return;
      setOpen(false);
      if (item.link_url) navigate(item.link_url);
    } catch {
      if (currentIdentity.current === user)
        setError(
          "Não foi possível marcar a notificação como lida. Tente novamente.",
        );
    } finally {
      if (currentIdentity.current === user) setReading(null);
    }
  };
  return (
    <div className="relative shrink-0">
      <button
        ref={button}
        type="button"
        aria-label="Notificações"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={!identity}
        onClick={() => {
          if (!open) void load();
          setOpen((value) => !value);
        }}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-surface-200 text-surface-600 hover:border-primary-200 hover:bg-primary-50 hover:text-primary-700"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-error-600 px-1 text-[10px] font-extrabold text-white">
            {Math.min(unread, 9)}
            {unread > 9 ? "+" : ""}
          </span>
        )}
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            id={id}
            role="dialog"
            aria-labelledby={`${id}-title`}
            style={position}
            className="fixed z-[100] box-border flex min-w-0 max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl border border-surface-200 bg-white shadow-elevated"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-surface-100 px-4 py-3">
              <div className="min-w-0">
                <p
                  id={`${id}-title`}
                  className="text-sm font-extrabold text-surface-950"
                >
                  Notificações
                </p>
                <p className="text-xs text-surface-500">{unread} não lida(s)</p>
              </div>
              <button
                ref={closeButton}
                type="button"
                aria-label="Fechar notificações"
                onClick={close}
                className="shrink-0 rounded-lg p-2 text-surface-500 hover:bg-surface-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain touch-pan-y">
              {error && (
                <div className="p-4 text-sm">
                  <p role="alert" className="text-error-700">
                    {error}
                  </p>
                  <button
                    type="button"
                    className="mt-2 font-semibold text-primary-700"
                    onClick={() => void load()}
                  >
                    Tentar novamente
                  </button>
                </div>
              )}
              {!error && !items.length ? (
                <p className="px-4 py-10 text-center text-sm text-surface-500">
                  Nenhum aviso novo.
                </p>
              ) : (
                items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={reading !== null}
                    onClick={() => void openItem(item)}
                    className={`block w-full border-b border-surface-100 px-4 py-3 text-left hover:bg-surface-50 disabled:opacity-60 ${!item.lida_em ? "bg-primary-50/50" : ""}`}
                  >
                    <div className="flex gap-2">
                      <p className="min-w-0 flex-1 break-words text-sm font-bold text-surface-900">
                        {item.titulo}
                      </p>
                      {item.lida_em && (
                        <CheckCheck
                          size={14}
                          className="shrink-0 text-success-600"
                        />
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 break-words text-xs leading-5 text-surface-600">
                      {item.mensagem}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
