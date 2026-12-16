export var pageKey = (url: URL) => url.pathname + url.search;

export var createPagePreloader = <T>(
  load: (url: URL) => Promise<T>,
  lifetime: number,
  now = () => performance.now()
) => {
  type Entry = {
    page: Promise<T>;
    until: number;
    timer: ReturnType<typeof setTimeout>;
  };

  const pages = new Map<string, Entry>();
  const remove = (key: string, entry: Entry) =>
    void (
      pages.get(key) === entry && (clearTimeout(entry.timer), pages.delete(key))
    );

  const cached = (key: string, consume: boolean) => {
    const entry = pages.get(key);
    const fresh = entry && now() < entry.until;
    void (entry && (consume || !fresh) && remove(key, entry));
    return fresh ? entry.page : undefined;
  };

  const remember = (key: string, page: Promise<T>) => {
    const expire = () => remove(key, entry);
    const entry: Entry = {
      page,
      until: now() + lifetime,
      timer: setTimeout(expire, lifetime),
    };
    pages.set(key, entry);
    void page.catch(expire);
  };

  return {
    preload: (url: URL) =>
      ((key) => void (cached(key, false) ?? remember(key, load(url))))(
        pageKey(url)
      ),
    take: (url: URL) => cached(pageKey(url), true) ?? load(url),
  };
};
