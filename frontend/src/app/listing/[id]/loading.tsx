import React from 'react';
import { DetailPageSkeleton } from '@/lib/instantTransitCache';

export default function ListingRouteLoading() {
  return <DetailPageSkeleton withHeader={false} />;
}

