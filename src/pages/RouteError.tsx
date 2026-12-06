import { isRouteErrorResponse, useRouteError } from 'react-router';
import { Button, LinkButton } from '@/components/ui/Button';
import { errorMessage } from '@/lib/utils';

/** Shown when a route throws while rendering or loading a chunk. */
export default function RouteError() {
  const error = useRouteError();
  const chunkFailed = error instanceof Error && /dynamically imported module|Loading chunk|Failed to fetch/i.test(error.message);
  const message = isRouteErrorResponse(error) ? `${error.status} ${error.statusText}` : errorMessage(error);

  return (
    <div className="container-k flex min-h-dvh flex-col justify-center py-24">
      <h1 className="font-display text-3xl font-medium md:text-4xl">{chunkFailed ? 'A newer version is available' : 'This screen hit an error'}</h1>
      <p className="mt-3 max-w-lg text-fog">
        {chunkFailed ? 'Kurova AI was updated while this tab was open. Reload to get the latest version.' : message}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button onClick={() => window.location.reload()}>Reload the page</Button>
        <LinkButton to="/" variant="secondary">
          Go to the homepage
        </LinkButton>
      </div>
    </div>
  );
}
