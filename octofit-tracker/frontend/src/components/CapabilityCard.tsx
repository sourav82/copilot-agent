import { useEffect, useState, type ReactNode } from 'react';

type Props<T> = {
  title: string;
  description: string;
  emptyMessage: string;
  loadItems: () => Promise<T[]>;
  renderItem: (item: T) => ReactNode;
};

type ResourceState<T> =
  | { status: 'loading' }
  | { status: 'success'; items: T[] }
  | { status: 'error'; message: string };

export function CapabilityCard<T>({ title, description, emptyMessage, loadItems, renderItem }: Props<T>) {
  const [resource, setResource] = useState<ResourceState<T>>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    setResource({ status: 'loading' });
    void loadItems()
      .then((items) => {
        if (active) setResource({ status: 'success', items });
      })
      .catch((error: unknown) => {
        if (active) {
          setResource({
            status: 'error',
            message: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [loadItems]);

  let content: ReactNode;
  if (resource.status === 'loading') {
    content = <p role="status">Loading {title.toLowerCase()}...</p>;
  } else if (resource.status === 'error') {
    content = <p role="alert">Unable to load {title.toLowerCase()}: {resource.message}</p>;
  } else if (resource.items.length === 0) {
    content = <p>{emptyMessage}</p>;
  } else {
    content = <ul>{resource.items.map((item, index) => <li key={index}>{renderItem(item)}</li>)}</ul>;
  }

  return <section className="card h-100"><div className="card-body"><h2 className="h4">{title}</h2><p>{description}</p>{content}</div></section>;
}
