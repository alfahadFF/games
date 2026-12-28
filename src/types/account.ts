import type { Timestamp } from 'firebase/firestore';

export type ParentRole = 'player' | 'father' | 'mother';
export type ChildAgeGroup = '4-6' | '7-9' | '10-12';
export type ChildAvatarIcon = 'star' | 'rocket' | 'crown' | 'shield' | 'sparkles' | 'gamepad';

export type TxType =
  | 'free_daily'
  | 'welcome_bonus'
  | 'game_reward'
  | 'parent_gift'
  | 'purchase'
  | 'redeem_prize';

export type TxStatus = 'completed' | 'pending_delivery' | 'delivered';

export interface ParentAccount {
  uid: string;
  email: string;
  displayName: string;
  parentRole: ParentRole;
  parentPinHash: string;
  tokens: number;
  totalEarnedTokens: number;
  lastFreeClaimDate: string;
  dailyCompletedDates: string[];
  dailyStreak: number;
  timeChallengeWins: number;
  aiChallengeWins: number;
  masteredRuleIds: string[];
  badges: string[];
  redeemedPrizeIds: string[];
  favorites: string[];
  recentIds: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ChildAccount {
  id: string;
  parentUid: string;
  displayName: string;
  ageGroup: ChildAgeGroup;
  avatarIcon: ChildAvatarIcon;
  tokens: number;
  totalEarnedTokens: number;
  lastFreeClaimDate: string;
  dailyCompletedDates: string[];
  dailyStreak: number;
  timeChallengeWins: number;
  aiChallengeWins: number;
  masteredRuleIds: string[];
  badges: string[];
  redeemedPrizeIds: string[];
  favorites: string[];
  recentIds: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CustomPrize {
  id: string;
  parentUid: string;
  title: string;
  description: string;
  costTokens: number;
  createdAt?: Timestamp;
}

export interface TokenTransaction {
  id: string;
  parentUid: string;
  profileId: string;
  profileName: string;
  txType: TxType;
  amount: number;
  title: string;
  status: TxStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RewardPrizeItem {
  id: string;
  title: string;
  description: string;
  costTokens: number;
  category: 'digital' | 'family';
  requiresParentDelivery: boolean;
  badgeText?: string;
}

export interface TokenPackageItem {
  id: string;
  title: string;
  baseTokens: number;
  bonusTokens: number;
  priceLabel: string;
  highlight?: boolean;
}
