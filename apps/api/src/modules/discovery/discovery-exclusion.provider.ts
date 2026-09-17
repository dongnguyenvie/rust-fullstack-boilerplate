import { Injectable } from '@nestjs/common';

/**
 * Ids a viewer must never see again (DIS-3): swiped, matched (ever), blocked in
 * either direction. The swipes, matches and safety modules each register one;
 * with none registered the deck excludes nobody.
 */
export interface DiscoveryExclusionProvider {
  excludedUserIds(viewerId: string): Promise<string[]>;
  /**
   * Members who liked the viewer and are still unswiped, for the deck boost.
   * Optional: only the swipes module implements it.
   */
  likedViewerIds?(viewerId: string): Promise<string[]>;
  /** Members who super liked the viewer and are still unswiped, newest first (DIS-42). Optional, swipes only. */
  superLikedViewerIds?(viewerId: string): Promise<string[]>;
}

/** Collects providers; modules call `register` from `onModuleInit`. */
@Injectable()
export class DiscoveryExclusions {
  private readonly providers: DiscoveryExclusionProvider[] = [];

  register(provider: DiscoveryExclusionProvider) {
    this.providers.push(provider);
  }

  async excludedUserIds(viewerId: string): Promise<string[]> {
    const lists = await Promise.all(this.providers.map((p) => p.excludedUserIds(viewerId)));
    return [...new Set(lists.flat())];
  }

  async likedViewerIds(viewerId: string): Promise<string[]> {
    const lists = await Promise.all(this.providers.map((p) => p.likedViewerIds?.(viewerId) ?? []));
    return [...new Set(lists.flat())];
  }

  async superLikedViewerIds(viewerId: string): Promise<string[]> {
    const lists = await Promise.all(this.providers.map((p) => p.superLikedViewerIds?.(viewerId) ?? []));
    return [...new Set(lists.flat())];
  }
}
