import { Locale } from '../types/vibe';

export interface TranslationDictionary {
  common: {
    yearsOld: string;
    memberFallback: string;
  };
  brand: {
    name: string;
    slogan: string;
    demoBanner: string;
  };
  nav: {
    primaryNavLabel: string;
    mobileNavLabel: string;
    home: string;
    sidequest: string;
    vibe: string;
    discover: string;
    messages: string;
    unfiltered: string;
    profile: string;
    admin: string;
    create: string;
    searchPlaceholder: string;
    sidebarLabel: string;
    communityDockLabel: string;
  };
  controls: {
    darkMode: string;
    lightMode: string;
    language: string;
    demoAccount: string;
    cloudAccount: string;
    resetDemo: string;
    resetDemoTitle: string;
    notifications: string;
    markAllRead: string;
    noNotifications: string;
    minorProtectedTag: string;
    adultTag: string;
    adminTag: string;
    activeSidequestTitle: string;
    activeMembersTitle: string;
    messageMember: string;
    streakLabel: string;
    sidePanelLabel: string;
    sidePanelOpen: string;
    sidePanelClose: string;
    sidePanelShort: string;
    roles: {
      member: string;
      moderator: string;
      admin: string;
    };
  };
  sidequest: {
    title: string;
    subtitle: string;
    newQuest: string;
    scopesAriaLabel: string;
    filters: {
      all: string;
      collective: string;
      daily: string;
      weekly: string;
      global: string;
      friend: string;
      event: string;
    };
    difficulty: {
      easy: string;
      medium: string;
      hard: string;
      extreme: string;
    };
    statuses: {
      available: string;
      in_progress: string;
      completed: string;
      expired: string;
    };
    joinQuest: string;
    advanceStep: string;
    completeQuest: string;
    completed: string;
    expiredAction: string;
    alreadyCompletedHint: string;
    expiredHint: string;
    objectiveIncompleteHint: string;
    openDetails: string;
    backToQuests: string;
    detailsTitle: string;
    detailedBriefLabel: string;
    categoryLabel: string;
    difficultyLabel: string;
    durationLabel: string;
    rewardLabel: string;
    objectiveLabel: string;
    progressLabel: string;
    statusLabel: string;
    conditionsTitle: string;
    conditionsSubtitle: string;
    stepsUnit: string;
    participants: string;
    xpProgress: string;
    level: string;
    nextLevelIn: string;
    streak: string;
    days: string;
    badgesTitle: string;
    unlocked: string;
    locked: string;
    emptyTitle: string;
    emptyDesc: string;
    activeQuestHeader: string;
    liveTimer: string;
    claim: string;
    vibePointsLabel: string;
    badgesSubtitle: string;
    xpVsVibeHint: string;
    xpRankRuleTag: string;
    vibeEngagementTag: string;
    allQuestsDoneTitle: string;
    allQuestsDoneCta: string;
    dismissActiveQuest: string;
    showActiveQuest: string;
    rankTierGold: string;
    rankTitleLabel: string;
    smallChallengeLabel: string;
    grandChallengeLabel: string;
    extremeChallengeLabel: string;
    nextRankLabel: string;
    xpMissingSuffix: string;
    maxRankLabel: string;
    vibeurGoalLabel: string;
    vibeurCertifiedBadge: string;
    vibeurBadgeAria: string;
    viewAllRanks: string;
    openRanksPage: string;
    ranksDrawerTitle: string;
    ranksDrawerSubtitle: string;
    currentRankTag: string;
    reachedRankTag: string;
    xpThresholdPlus: string;
    celebrationTitle: string;
    celebrationSubtitle: string;
    celebrationBadgeNotice: string;
    celebrationCta: string;
    ranksPage: {
      title: string;
      subtitle: string;
      backToQuests: string;
      currentRankCardTitle: string;
      nextRankCardTitle: string;
      conditionsHeading: string;
      rewardsHeading: string;
      allRanksTitle: string;
      allRanksSubtitle: string;
      thresholdLabel: string;
      rangeLabel: string;
      xpToReachPrefix: string;
      unlockedStatus: string;
      currentStatus: string;
      lockedStatus: string;
      maxRankReachedTitle: string;
      maxRankReachedDesc: string;
      easyQuestsEquivalent: string;
      grandQuestsEquivalent: string;
      extremeQuestsEquivalent: string;
      orPostsEquivalent: string;
      totalXpLabel: string;
      progressToNextLabel: string;
      xpOnlyNotice: string;
    };
    collective: {
      badge: string;
      cadences: {
        daily: string;
        weekly: string;
        event: string;
      };
      invitesBannerTitle: string;
      invitesBannerSubtitle: string;
      invitedByLabel: string;
      acceptInvite: string;
      declineInvite: string;
      inviteAcceptedToast: string;
      inviteDeclinedToast: string;
      joinTeam: string;
      teamJoinedToast: string;
      teamFullError: string;
      collectiveProgressLabel: string;
      teamNameLabel: string;
      participantsTitle: string;
      captainRole: string;
      memberRole: string;
      eligibleBadge: string;
      needsContributionBadge: string;
      rewardedBadge: string;
      contributionsCountSuffix: string;
      inviteSectionTitle: string;
      inviteSelectPlaceholder: string;
      inviteButton: string;
      inviteSentToast: string;
      pendingInviteTag: string;
      noEligibleCandidates: string;
      contributeTitle: string;
      contributeSubtitle: string;
      proofTypeLabel: string;
      proofTypes: {
        milestone_log: string;
        creative_note: string;
        community_post: string;
      };
      proofSummaryLabel: string;
      proofSummaryPlaceholder: string;
      stepsDeltaLabel: string;
      submitContribution: string;
      contributionAddedToast: string;
      verifiedLogTitle: string;
      verifiedLogEmpty: string;
      verificationCodePrefix: string;
      validateTeamBtn: string;
      rewardsDistributedToast: string;
      rewardsAlreadyLocked: string;
      objectiveIncompleteLock: string;
      noVerifiedContributorsLock: string;
      discussionTitle: string;
      discussionSubtitle: string;
      discussionEmpty: string;
      discussionPlaceholder: string;
      sendMessageBtn: string;
      joinToParticipateHint: string;
    };
    leaderboard: {
      title: string;
      subtitle: string;
      scopesAriaLabel: string;
      periodsAriaLabel: string;
      communityFilterAriaLabel: string;
      scopes: {
        friends: string;
        community: string;
        global: string;
      };
      periods: {
        today: string;
        week: string;
        month: string;
        all: string;
      };
      periodRuleHint: string;
      allTimeRuleHint: string;
      allMyCommunities: string;
      participantsSuffix: string;
      yourPositionTitle: string;
      yourPositionNotRanked: string;
      podiumFirst: string;
      podiumSecond: string;
      podiumThird: string;
      colPosition: string;
      colMember: string;
      colRank: string;
      colPeriodXp: string;
      colAllTimeXp: string;
      totalXpPrefix: string;
      youBadge: string;
      friendBadge: string;
      loadingLabel: string;
      emptyFriendsTitle: string;
      emptyFriendsDesc: string;
      emptyCommunityTitle: string;
      emptyCommunityDesc: string;
      emptyGlobalTitle: string;
      emptyGlobalDesc: string;
      guestPrivateTitle: string;
      guestPrivateDesc: string;
      errorLoad: string;
      retryBtn: string;
    };
  };
  vibe: {
    title: string;
    subtitle: string;
    newPost: string;
    allCommunities: string;
    yourInterests: string;
    communitiesTitle: string;
    join: string;
    joined: string;
    members: string;
    commentSingular: string;
    comments: string;
    addComment: string;
    postComment: string;
    commentPlaceholder: string;
    report: string;
    blockUser: string;
    blockedBanner: string;
    unblock: string;
    emptyFeedTitle: string;
    emptyFeedDesc: string;
    resetFilters: string;
    composerPlaceholder: string;
    selectCommunity: string;
    publish: string;
    trendingCommunities: string;
    featuredSessionLabel: string;
    liveChatTitle: string;
    chatPlaceholder: string;
    chatEmpty: string;
    playPreview: string;
    pausePreview: string;
    muteAudio: string;
    unmuteAudio: string;
    feedSectionTitle: string;
    filterForYou: string;
    filterMyCommunities: string;
    filterTrending: string;
    attachPhoto: string;
    attachAudio: string;
    attachPoll: string;
    attachQuest: string;
    photoChoiceLabel: string;
    photoPresetSynth: string;
    photoPresetArt: string;
    photoPresetBuilders: string;
    audioTitlePlaceholder: string;
    audioBpmLabel: string;
    pollOptionAPlaceholder: string;
    pollOptionBPlaceholder: string;
    selectQuestLabel: string;
    noQuestOption: string;
    xpRewardBadge: string;
    votesLabel: string;
    pollVotedLabel: string;
    hideComments: string;
    showComments: string;
    reactions: {
      spark: string;
      clap: string;
      fire: string;
    };
  };
  unfiltered: {
    title: string;
    subtitle: string;
    qotdLabel: string;
    pollsTitle: string;
    pollsSectionHeading: string;
    pollsFilterAriaLabel: string;
    filterAll: string;
    filterActive: string;
    filterClosed: string;
    activePollTag: string;
    closedBadge: string;
    closedNotice: string;
    hiddenResultsNotice: string;
    openResultsNotice: string;
    yourVoteTag: string;
    leadingOptionTag: string;
    signInToVote: string;
    alreadyVotedError: string;
    voteError: string;
    submittingVote: string;
    emptyPolls: string;
    byCreator: string;
    allCategories: string;
    categoryFilterAriaLabel: string;
    discussionsTitle: string;
    totalVotes: string;
    voted: string;
    votePrompt: string;
    moderatedLabel: string;
    matureBadge: string;
    minorGatedTitle: string;
    minorGatedDesc: string;
    shareOpinion: string;
    opinionPlaceholder: string;
    newDiscussion: string;
    newOpenDiscussion: string;
    report: string;
    emptyDiscussions: string;
    sortAriaLabel: string;
    sortRecent: string;
    sortPopular: string;
    sortActive: string;
    followDiscussion: string;
    followingDiscussion: string;
    followToastOn: string;
    followToastOff: string;
    replyAction: string;
    replyPlaceholder: string;
    sendReply: string;
    editComment: string;
    saveComment: string;
    deleteComment: string;
    editedTag: string;
    hideContent: string;
    blockAuthor: string;
    hiddenToast: string;
    blockedToast: string;
    commentDeletedToast: string;
    commentUpdatedToast: string;
    loadMoreDiscussions: string;
    loadingDiscussions: string;
    remainingLabel: string;
    signInToInteract: string;
    noCommentsYet: string;
    showThreadReplies: string;
    hideThreadReplies: string;
    moderationMenuAria: string;
    discussionCategoriesLabel: string;
    allDiscussionCategories: string;
    debateFilterAll: string;
    debateFilterTrending: string;
    debateFilterRecent: string;
    debateFilterMostCommented: string;
    debateFilterDailyQuestion: string;
    dailyQuestionBadge: string;
    emptyFilteredDiscussions: string;
    resetDiscussionFilters: string;
  };
  discover: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    searchLabel: string;
    clearSearch: string;
    allCategories: string;
    categories: {
      creative: string;
      music: string;
      tech: string;
      sport: string;
      culture: string;
    };
    featuredQuestsTitle: string;
    creatorsTitle: string;
    openFeed: string;
    openQuests: string;
    noResults: string;
    searchEmptyTitle: string;
    searchEmptyDesc: string;
    resetSearchBtn: string;
    searchingLabel: string;
    suggestionsTitle: string;
    recentSearchesTitle: string;
    clearHistoryBtn: string;
    removeHistoryAria: string;
    searchResultsTitle: string;
    resultsGroups: {
      communities: string;
      users: string;
      themes: string;
      quests: string;
      events: string;
    };
    entityBadges: {
      community: string;
      user: string;
      theme: string;
      quest: string;
      event: string;
    };
    activeRecentSuffix: string;
    privacy: {
      public: string;
      request_to_join: string;
      private: string;
    };
    viewCommunity: string;
    backToDiscover: string;
    joinBlockedGuest: string;
    sections: {
      recommendedTitle: string;
      recommendedSubtitle: string;
      popularTitle: string;
      popularSubtitle: string;
      newTitle: string;
      newSubtitle: string;
      activeTitle: string;
      activeSubtitle: string;
      friendsTitle: string;
      friendsSubtitle: string;
    };
    reasons: {
      interest_match: string;
      activity_affinity: string;
      friend_circle: string;
      fresh_pick: string;
    };
    friendsJoinedPrefix: string;
    refreshRecommendations: string;
    loadMoreCommunities: string;
    loadingMore: string;
    emptyRecommended: string;
    emptyFriendsSection: string;
    emptyCategorySection: string;
    minorSafeFilterNotice: string;
    detail: {
      membersStat: string;
      activeRecentStat: string;
      postsStat: string;
      eventsStat: string;
      recentPostsTitle: string;
      recentPostsEmpty: string;
      upcomingEventsTitle: string;
      upcomingEventsEmpty: string;
      activeQuestsTitle: string;
      activeQuestsEmpty: string;
      rsvpJoin: string;
      rsvpGoing: string;
      rsvpSignInHint: string;
      attendeesSuffix: string;
      openQuestInSidequest: string;
      forbiddenMinorTitle: string;
      forbiddenMinorDesc: string;
      notFoundTitle: string;
      loadingDetail: string;
    };
    events: {
      sectionTitle: string;
      sectionSubtitle: string;
      publishBtn: string;
      publishCommunityHint: string;
      allTypes: string;
      types: {
        online_event: string;
        creative_contest: string;
        collective_challenge: string;
        workshop: string;
        supervised_meetup: string;
      };
      participateBtn: string;
      participatingBtn: string;
      viewDetailsBtn: string;
      organizedByPrefix: string;
      participantsSuffix: string;
      timezoneLabel: string;
      locationLabel: string;
      privacyNoticeShort: string;
      emptyFiltered: string;
      loadMoreEvents: string;
      loadingEvents: string;
      remindersBarTitle: string;
      remindersEmpty: string;
      reminderActiveBadge: string;
      reminderLeadOptions: {
        m15: string;
        h1: string;
        h24: string;
      };
      markAllEventsRead: string;
      detail: {
        backToDiscover: string;
        backToCommunity: string;
        loading: string;
        notFoundTitle: string;
        forbiddenMinorTitle: string;
        forbiddenMinorDesc: string;
        dateAndTimeTitle: string;
        timezoneExplicitLabel: string;
        safeLocationTitle: string;
        supervisionTitle: string;
        privacyGuardNotice: string;
        organizerTitle: string;
        openCommunityBtn: string;
        joinCommunityNotice: string;
        attendeesTitle: string;
        noAttendeesYet: string;
        remindersTitle: string;
        remindersDesc: string;
        reminderToggleLabel: string;
        reminderLeadLabel: string;
        reminderScheduledPrefix: string;
        reminderSendTestBtn: string;
        reminderSentToast: string;
        reminderSavedToast: string;
        notificationsTitle: string;
        notificationsEmpty: string;
        signInReminderHint: string;
      };
      publishModal: {
        title: string;
        subtitle: string;
        closeAria: string;
        noCommunityJoinedTitle: string;
        noCommunityJoinedDesc: string;
        communityLabel: string;
        eventTypeLabel: string;
        titleLabel: string;
        titlePlaceholder: string;
        descriptionLabel: string;
        descriptionPlaceholder: string;
        dateLabel: string;
        timeLabel: string;
        timezoneLabel: string;
        durationLabel: string;
        durationHoursSuffix: string;
        locationLabel: string;
        locationPlaceholder: string;
        locationPrivacyHint: string;
        coverLabel: string;
        adultOnlyLabel: string;
        adultOnlyHint: string;
        cancelBtn: string;
        submitBtn: string;
        submittingBtn: string;
        publishedToast: string;
        errors: {
          communityRequired: string;
          titleRequired: string;
          titleTooShort: string;
          descriptionRequired: string;
          descriptionTooShort: string;
          unsafeContactInfo: string;
          invalidDateTime: string;
          eventInPast: string;
          invalidTimezone: string;
          locationRequired: string;
          unsafePrivateLocation: string;
          invalidImage: string;
          minorCannotPublish18Plus: string;
          notCommunityMember: string;
          forbiddenMinor: string;
          notFound: string;
          generic: string;
        };
      };
    };
  };
  profile: {
    title: string;
    subtitle: string;
    ageSafetyTitle: string;
    minorSafetyActive: string;
    minorSafetyDesc: string;
    standardSafetyDesc: string;
    dmPolicyLabel: string;
    dmRestricted: string;
    dmMutuals: string;
    dmCommunity: string;
    interestsTitle: string;
    interestsHint: string;
    achievementsTitle: string;
    blockedUsersTitle: string;
    noBlockedUsers: string;
    unblockUser: string;
    statsXp: string;
    statsVibePoints: string;
    statsQuests: string;
    statsCommunities: string;
    openAdminPanel: string;
    editProfileBtn: string;
    customizeTitle: string;
    customizeSubtitle: string;
    tabEdit: string;
    tabPreview: string;
    livePreviewTitle: string;
    previewHint: string;
    bannerSectionLabel: string;
    uploadBannerBtn: string;
    resetBannerBtn: string;
    avatarSectionLabel: string;
    uploadAvatarBtn: string;
    studioAvatarsLabel: string;
    displayNameLabel: string;
    usernameLabel: string;
    bioLabel: string;
    bioPlaceholder: string;
    locationLabel: string;
    locationPlaceholder: string;
    locationPrivacyHint: string;
    clearLocationAria: string;
    tagsSectionLabel: string;
    tagsPlaceholder: string;
    addTagBtn: string;
    tagsSuggestionsLabel: string;
    tagsLimitHint: string;
    removeTagAria: string;
    saveProfileBtn: string;
    savingProfileBtn: string;
    savedProfileToast: string;
    backToEditBtn: string;
    unsavedChangesBadge: string;
    errUsernameInvalid: string;
    errDisplayNameShort: string;
    errBioUnsafe: string;
    errPreciseAddress: string;
    errInvalidImage: string;
    errSaveFailed: string;
    progressionTitle: string;
    progressionSubtitle: string;
    levelLabel: string;
    nextLevelLabel: string;
    xpNeededExact: string;
    rankTierPrefix: string;
    nextRankInPrefix: string;
    xpVsVibeTitle: string;
    xpRuleHeading: string;
    vibePointsRuleHeading: string;
    badgesEarnedTitle: string;
    badgesToUnlockTitle: string;
    rarityFilterLabel: string;
    rarityAll: string;
    rarityRare: string;
    rarityEpic: string;
    rarityLegendary: string;
    conditionLabel: string;
    unlockedLabel: string;
    noBadgesEarned: string;
    allBadgesUnlocked: string;
    historySectionTitle: string;
    xpHistoryTab: string;
    vibePointsHistoryTab: string;
    questsHistoryTab: string;
    noXpHistoryTitle: string;
    noXpHistoryDesc: string;
    noVibePointsHistoryTitle: string;
    noVibePointsHistoryDesc: string;
    noQuestsHistoryTitle: string;
    noQuestsHistoryDesc: string;
    actionQuestCompleted: string;
    actionCollectiveQuest: string;
    actionPostPublished: string;
    actionStarterBonus: string;
    actionPollVoted: string;
    actionDiscussionCreated: string;
    actionDiscussionCommented: string;
    actionEventRsvp: string;
    goToSidequestCta: string;
    goToVibeCta: string;
    navAriaLabel: string;
    navTabs: {
      publications: string;
      activities: string;
      badges: string;
      communities: string;
    };
    publicationsTitle: string;
    publicationsSubtitle: string;
    newPublicationBtn: string;
    emptyPublicationsTitle: string;
    emptyPublicationsDesc: string;
    emptyPublicationsCta: string;
    openCommunityFeedBtn: string;
    activitiesTitle: string;
    activitiesSubtitle: string;
    activityFilters: {
      all: string;
      post: string;
      quest: string;
      comment: string;
      discussion: string;
    };
    activityBadges: {
      post: string;
      quest: string;
      comment: string;
      discussion: string;
    };
    emptyActivitiesTitle: string;
    emptyActivitiesDesc: string;
    emptyFilteredActivities: string;
    viewInAppBtn: string;
    communitiesTitle: string;
    communitiesSubtitle: string;
    discoverCommunitiesCta: string;
    leaveCommunityBtn: string;
    emptyCommunitiesTitle: string;
    emptyCommunitiesDesc: string;
    membersCountLabel: string;
    minorSafeTag: string;
    safety: {
      sectionTitle: string;
      sectionSubtitle: string;
      minorProtectionBadge: string;
      adultProtectionBadge: string;
      minorBannerTitle: string;
      minorBannerDesc: string;
      crossAgeRuleNote: string;
      lockedForMinors: string;
      savingLabel: string;
      savedToast: string;
      minorBlockedToast: string;
      errorToast: string;
      privacyGroupTitle: string;
      profileVisibilityLabel: string;
      profileVisibilityHint: string;
      dmPolicyLabel: string;
      dmPolicyHint: string;
      commentPolicyLabel: string;
      commentPolicyHint: string;
      communitiesVisibilityLabel: string;
      communitiesVisibilityHint: string;
      options: {
        public: string;
        everyone: string;
        community_members: string;
        mutuals_only: string;
        restricted_minor: string;
        private: string;
        nobody: string;
      };
      notificationsTitle: string;
      notificationsSubtitle: string;
      notifMessagesLabel: string;
      notifMessagesDesc: string;
      notifCommentsLabel: string;
      notifCommentsDesc: string;
      notifQuestsLabel: string;
      notifQuestsDesc: string;
      notifCommunityLabel: string;
      notifCommunityDesc: string;
      blockedSectionTitle: string;
      blockedSectionSubtitle: string;
      blockPickerLabel: string;
      blockPickerPlaceholder: string;
      blockUserBtn: string;
      blockedToast: string;
      unblockedToast: string;
      noMoreMembersToBlock: string;
      reportSectionTitle: string;
      reportSectionSubtitle: string;
      reportTargetLabel: string;
      reportGeneralOption: string;
      reportActionBtn: string;
      reportsSubmittedLabel: string;
    };
  };
  admin: {
    title: string;
    subtitle: string;
    demoWarning: string;
    accessDeniedTitle: string;
    accessDeniedDesc: string;
    switchToAdmin: string;
    sectionsAriaLabel: string;
    tabs: {
      overview: string;
      reports: string;
      users: string;
      content: string;
      ranks: string;
      logs: string;
    };
    ranksConfig: {
      title: string;
      subtitle: string;
      bronzeLockedHint: string;
      minXpLabel: string;
      rangePreviewLabel: string;
      saveBtn: string;
      savingBtn: string;
      resetBtn: string;
      savedToast: string;
      resetToast: string;
      forbiddenError: string;
      saveError: string;
      errInvalidNumber: string;
      errBronzeZero: string;
      errMustAscend: string;
      errTooHigh: string;
    };
    kpiUsers: string;
    kpiPendingReports: string;
    kpiQuestsActive: string;
    kpiPollsVotes: string;
    pendingReportsTitle: string;
    noPendingReports: string;
    hideContent: string;
    dismissReport: string;
    suspendUser: string;
    unsuspendUser: string;
    suspendedBadge: string;
    restoreContent: string;
    archiveQuest: string;
    statusArchived: string;
    statusActive: string;
    deletedContentTitle: string;
    noDeletedContent: string;
    auditLogTitle: string;
    communitiesManage: string;
    questsManage: string;
    communitySafety: {
      minorSafe: string;
      adultOnly: string;
    };
    targetTypes: {
      post: string;
      discussion: string;
      comment: string;
      poll: string;
      user: string;
    };
    logReasons: {
      dismissed: string;
      suspended: string;
      unsuspended: string;
      restored: string;
      archived: string;
      unarchived: string;
      seedVerified: string;
    };
  };
  modals: {
    createTitle: string;
    tabPost: string;
    tabQuest: string;
    tabPoll: string;
    tabDiscussion: string;
    pollCreatorTitle: string;
    pollQuestionLabel: string;
    pollQuestionPlaceholder: string;
    pollContextLabel: string;
    pollContextPlaceholder: string;
    pollOptionsLabel: string;
    pollOptionPlaceholder: string;
    addPollOption: string;
    removePollOption: string;
    pollCategoryLabel: string;
    pollDurationLabel: string;
    pollVisibilityLabel: string;
    pollVisibilityAfterVote: string;
    pollVisibilityAfterVoteHint: string;
    pollVisibilityImmediate: string;
    pollVisibilityImmediateHint: string;
    previewPoll: string;
    editPoll: string;
    publishPoll: string;
    publishingPoll: string;
    pollPreviewBanner: string;
    pollPublishedToast: string;
    pollCreatorAttribution: string;
    pollAntiAbuseHint: string;
    questTitleLabel: string;
    questDescLabel: string;
    questDetailedDescLabel: string;
    questDetailedDescPlaceholder: string;
    questScopeLabel: string;
    questDifficultyLabel: string;
    questCategoryLabel: string;
    questDurationLabel: string;
    questObjectiveLabel: string;
    questObjectivePlaceholder: string;
    questTargetStepsLabel: string;
    questConditionsLabel: string;
    questConditionsPlaceholder: string;
    defaultQuestCategory: string;
    questModeLabel: string;
    questModeSolo: string;
    questModeCollective: string;
    collectiveCadenceLabel: string;
    collectiveCommunityLabel: string;
    collectiveTeamNameLabel: string;
    collectiveTeamNamePlaceholder: string;
    collectiveInvitesLabel: string;
    collectiveNoMembersHint: string;
    collectiveCreateHint: string;
    discussionCategoryLabel: string;
    discussionTitleLabel: string;
    discussionPromptLabel: string;
    sensitivityLabel: string;
    sensitivityStandard: string;
    sensitivityMature: string;
    cancel: string;
    submit: string;
    reportTitle: string;
    reportReasonLabel: string;
    reportReasons: {
      harassment: string;
      spam: string;
      unsafe_minor: string;
      misinformation: string;
    };
    reportDetailsLabel: string;
    reportDetailsPlaceholder: string;
    sendReport: string;
  };
  validation: {
    requiredText: string;
    minLength: string;
    selectCommunity: string;
    questTitleShort: string;
    questObjectiveRequired: string;
    questCategoryRequired: string;
    questConditionsRequired: string;
    collectiveTeamNameRequired: string;
    collectiveCommunityRequired: string;
    contributionSummaryShort: string;
    contributionInvalidType: string;
    missionMessageShort: string;
    reportSuccess: string;
    unsafeContactInfo: string;
    rateLimitReached: string;
    dmNotAllowed: string;
    commentsRestricted: string;
    pollQuestionRequired: string;
    pollQuestionTooShort: string;
    pollQuestionTooLong: string;
    pollContextTooLong: string;
    pollOptionsCountInvalid: string;
    pollOptionEmpty: string;
    pollOptionTooLong: string;
    pollDuplicateOptions: string;
    pollInvalidCategory: string;
    pollInvalidDuration: string;
    pollAbusiveContent: string;
    pollRateLimitReached: string;
    pollDuplicateRecent: string;
    pollSignInRequired: string;
    commentTooLong: string;
    titleTooShort: string;
    titleTooLong: string;
    promptTooShort: string;
    promptTooLong: string;
  };
  pwa: {
    title: string;
    subtitle: string;
    installApp: string;
    installIOS: string;
    phoneGuideBtn: string;
    appUrlLabel: string;
    copyLink: string;
    copied: string;
    close: string;
    iosStepsTitle: string;
    iosStep1: string;
    iosStep2: string;
    androidHint: string;
    offlineNotice: string;
    installedLabel: string;
    promptTitle: string;
    promptDesc: string;
    promptCta: string;
    promptDismiss: string;
  };
  auth: {
    backdropAlt: string;
    createAccount: string;
    signIn: string;
    continueGuest: string;
    backToWelcome: string;
    signInTitle: string;
    signInSubtitle: string;
    quickAccountsLabel: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    submitSignIn: string;
    registerTitle: string;
    registerSubtitle: string;
    continueApple: string;
    continueGoogle: string;
    orDivider: string;
    emailOrPhoneLabel: string;
    emailOrPhonePlaceholder: string;
    submitSignUp: string;
    alreadyHaveAccount: string;
    noAccountYet: string;
    showPassword: string;
    hidePassword: string;
    completeProfileTitle: string;
    completeProfileSubtitle: string;
    methodPrefix: string;
    methodApple: string;
    methodGoogle: string;
    methodEmail: string;
    methodPhone: string;
    firstNameLabel: string;
    firstNamePlaceholder: string;
    lastNameLabel: string;
    lastNamePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    submitCompleteProfile: string;
    displayNameLabel: string;
    displayNamePlaceholder: string;
    cityLabel: string;
    cityPlaceholder: string;
    birthDateLabel: string;
    minorShieldAutoNotice: string;
    interestsLabel: string;
    submitRegister: string;
    errFirstNameShort: string;
    errLastNameShort: string;
    errPhoneInvalid: string;
    errDisplayNameShort: string;
    errUsernameShort: string;
    errUsernameNotFound: string;
    errContactInvalid: string;
    errPasswordShort: string;
    errAgeRange: string;
    errPickTwoInterests: string;
    welcomeToast: string;
    guestToast: string;
    signOutBtn: string;
    guestModeTag: string;
    signingInGoogle: string;
    errGoogleAuth: string;
    errGooglePopupClosed: string;
    cloudSyncedTag: string;
    showcaseSubtitle: string;
    showcaseFooterText: string;
    loginHeroTitle: string;
    loginHeroSubtitle: string;
    orContinueEmail: string;
    emailAddressLabel: string;
    emailAddressPlaceholder: string;
    forgotPassword: string;
    forgotPasswordHint: string;
    continueCta: string;
    termsLink: string;
    privacyLink: string;
    legalNotice: string;
    membersLabel: string;
    tagSynths: string;
    tagScreenprint: string;
    tagWebDesign: string;
    tagPhoto: string;
    backLabel: string;
    miniStickerSubtitle: string;
  };
  messages: {
    title: string;
    subtitle: string;
    conversationsList: string;
    selectConversation: string;
    backToList: string;
    searchPlaceholder: string;
    emptyConversations: string;
    emptyThread: string;
    inputPlaceholder: string;
    send: string;
    deleteMessage: string;
    deletedPlaceholder: string;
    unreadLabel: string;
    readLabel: string;
    sentLabel: string;
    canMessageLabel: string;
    restrictedLabel: string;
    minorShieldNotice: string;
    mutualsOnlyNotice: string;
    blockedNotice: string;
    suspendedNotice: string;
    reportUser: string;
    pickEmoji: string;
    attachMedia: string;
    recordVoice: string;
    snippetStudio: string;
    snippetVoice: string;
    minorShieldBadge: string;
    attachPhoto: string;
    attachDocument: string;
    removeAttachment: string;
    downloadDocument: string;
    openImageFullscreen: string;
    closeLightbox: string;
    recordingLabel: string;
    simulatedMicBadge: string;
    cancelRecording: string;
    sendVoiceNote: string;
    playVoiceNote: string;
    pauseVoiceNote: string;
    voiceNoteLabel: string;
    emojiSearchPlaceholder: string;
    emojiNoResults: string;
    reactToMessage: string;
    moreReactions: string;
    fileTooLargeError: string;
    micBlockedBanner: string;
    openFullscreenTab: string;
    dismissBanner: string;
    voiceCaptureError: string;
    voicePlaybackError: string;
    filterAll: string;
    filterUnread: string;
    filterOnline: string;
    clearSearch: string;
    pinnedSection: string;
    allSection: string;
    pinConversation: string;
    unpinConversation: string;
    muteConversation: string;
    unmuteConversation: string;
    mutedBadge: string;
    emptyUnreadFilter: string;
    emptyOnlineFilter: string;
    onlineStatus: string;
    offlineStatus: string;
    typingStatus: string;
    lastSeenPrefix: string;
    realtimeConnected: string;
    realtimeConnecting: string;
    realtimeReconnecting: string;
    realtimeOffline: string;
    viewProfile: string;
    conversationSettings: string;
    closeDrawer: string;
    pinnedMessagesTitle: string;
    noPinnedMessages: string;
    sharedMediaTitle: string;
    noSharedMedia: string;
    blockUser: string;
    unblockUser: string;
    safetyTitle: string;
    deliveredLabel: string;
    editedTag: string;
    replyAction: string;
    replyingToLabel: string;
    cancelReply: string;
    editAction: string;
    editingMessageLabel: string;
    saveEdit: string;
    cancelEdit: string;
    copyAction: string;
    copiedToast: string;
    forwardAction: string;
    forwardedTag: string;
    forwardTitle: string;
    forwardSearchPlaceholder: string;
    forwardEmpty: string;
    forwardedToast: string;
    pinAction: string;
    pinnedBadge: string;
    unpinAction: string;
    messageActionsMenu: string;
    attachVideo: string;
    attachVibePost: string;
    sharePostTitle: string;
    sharePostSearch: string;
    sharePostEmpty: string;
    unsupportedFileError: string;
    uploadingMedia: string;
    uploadFailedError: string;
    stopAndPreview: string;
    previewVoiceTitle: string;
    reRecordVoice: string;
    playbackSpeedLabel: string;
    memberSince: string;
    interestsLabel: string;
    communitiesLabel: string;
    profileRestrictedNotice: string;
    closeModal: string;
  };
}

export const TRANSLATIONS: Record<Locale, TranslationDictionary> = {
  fr: {
    common: {
      yearsOld: 'ans',
      memberFallback: 'Membre',
    },
    brand: {
      name: 'VIBE',
      slogan: 'Trouve les tiens. Crée ton monde.',
      demoBanner: 'Mode Démo · Données simulées',
    },
    nav: {
      primaryNavLabel: 'Navigation principale',
      mobileNavLabel: 'Navigation mobile',
      home: 'Accueil',
      sidequest: 'SIDEQUEST',
      vibe: 'VIBE',
      discover: 'Découvrir',
      messages: 'Messages',
      unfiltered: 'UNFILTERED',
      profile: 'Profil',
      admin: 'Admin',
      create: 'Créer',
      searchPlaceholder: 'Rechercher sur VIBE...',
      sidebarLabel: 'Navigation studio',
      communityDockLabel: 'Accès rapide aux communautés',
    },
    controls: {
      darkMode: 'Mode sombre',
      lightMode: 'Mode clair',
      language: 'Langue',
      demoAccount: 'Profil démo actif',
      cloudAccount: 'Compte connecté',
      resetDemo: 'Réinit.',
      resetDemoTitle: 'Réinitialiser les données démo',
      notifications: 'Notifications',
      markAllRead: 'Tout lire',
      noNotifications: 'Aucune nouvelle notification.',
      minorProtectedTag: '15-17 ans · Protection mineur',
      adultTag: '18-30 ans · Standard',
      adminTag: 'Modération & Admin',
      activeSidequestTitle: 'SIDEQUEST ACTIVE',
      activeMembersTitle: 'Membres actifs',
      messageMember: 'Écrire à',
      streakLabel: 'jours de suite',
      sidePanelLabel: 'Panneau latéral · Compte, Notifs & Thème',
      sidePanelOpen: 'Ouvrir',
      sidePanelClose: 'Masquer',
      sidePanelShort: 'Panneau',
      roles: {
        member: 'Membre',
        moderator: 'Modérateur',
        admin: 'Admin',
      },
    },
    sidequest: {
      title: 'SIDEQUEST',
      subtitle: 'Missions quotidiennes, défis collectifs et progression XP.',
      newQuest: 'Nouvelle quête',
      scopesAriaLabel: 'Portées des quêtes',
      filters: {
        all: 'Toutes',
        collective: 'Collectives',
        daily: 'Quotidiennes',
        weekly: 'Hebdo',
        global: 'Globales',
        friend: 'Entre amis',
        event: 'Événementielles',
      },
      difficulty: {
        easy: 'Facile',
        medium: 'Moyenne',
        hard: 'Difficile',
        extreme: 'Extrême',
      },
      statuses: {
        available: 'Disponible',
        in_progress: 'En cours',
        completed: 'Terminée',
        expired: 'Expirée',
      },
      joinQuest: 'Rejoindre',
      advanceStep: '+1 étape',
      completeQuest: 'Valider la quête',
      completed: 'Terminée',
      expiredAction: 'Expirée',
      alreadyCompletedHint: 'Quête déjà validée (récompense XP attribuée une seule fois).',
      expiredHint: 'Cette mission est expirée et ne peut plus être validée.',
      objectiveIncompleteHint: 'Complète toutes les étapes de l’objectif avant de valider.',
      openDetails: 'Voir les détails',
      backToQuests: 'Retour aux quêtes',
      detailsTitle: 'Détails de la mission',
      detailedBriefLabel: 'Brief complet de la mission',
      categoryLabel: 'Catégorie',
      difficultyLabel: 'Difficulté',
      durationLabel: 'Durée',
      rewardLabel: 'Récompense',
      objectiveLabel: 'Objectif mesurable',
      progressLabel: 'Progression',
      statusLabel: 'Statut',
      conditionsTitle: 'Conditions nécessaires pour réussir la mission',
      conditionsSubtitle: 'Valide chaque prérequis ci-dessous pour débloquer ta récompense XP.',
      stepsUnit: 'étapes',
      participants: 'participants',
      xpProgress: 'Progression XP',
      level: 'Niveau',
      nextLevelIn: 'Prochain niveau dans',
      streak: 'Série',
      days: 'jours',
      badgesTitle: 'Badges & Distinctions',
      unlocked: 'Débloqué',
      locked: 'Verrouillé',
      emptyTitle: 'Aucune quête dans cette catégorie',
      emptyDesc: 'Crée la première mission pour lancer la communauté.',
      activeQuestHeader: 'SIDEQUEST ACTIVE',
      liveTimer: 'Minuteur en direct',
      claim: 'RÉCLAMER',
      vibePointsLabel: 'Points VIBE',
      badgesSubtitle: 'Progression synchronisée avec ton profil et tes actions réelles.',
      xpVsVibeHint: 'Les rangs et classements utilisent uniquement les XP. Les Points VIBE reflètent ton engagement communautaire.',
      xpRankRuleTag: 'Score de rang & classements',
      vibeEngagementTag: 'Engagement communautaire',
      allQuestsDoneTitle: 'Toutes les quêtes actuelles sont accomplies !',
      allQuestsDoneCta: 'Créer une quête',
      dismissActiveQuest: 'Passer à la quête suivante',
      showActiveQuest: 'Afficher la quête active',
      rankTierGold: 'OR III',
      rankTitleLabel: 'CRÉATEUR STUDIO',
      smallChallengeLabel: 'Petit défi',
      grandChallengeLabel: 'Grand défi',
      extremeChallengeLabel: 'Défi extrême',
      nextRankLabel: 'Prochain rang :',
      xpMissingSuffix: 'XP restants',
      maxRankLabel: 'Rang maximum atteint · Statut certifié actif',
      vibeurGoalLabel: 'Certification VIBEUR',
      vibeurCertifiedBadge: 'VIBEUR CERTIFIÉ',
      vibeurBadgeAria: 'Certifié VIBEUR',
      viewAllRanks: 'Voir tous les rangs (Bronze → VIBEUR)',
      openRanksPage: 'Page des rangs',
      ranksDrawerTitle: 'Progression officielle des 7 rangs',
      ranksDrawerSubtitle: 'Valide des quêtes Faciles (+5 XP), Moyennes/Difficiles (+25 XP) et Extrêmes (+50 XP) pour gravir les 7 rangs jusqu’à VIBEUR.',
      currentRankTag: 'Rang actuel',
      reachedRankTag: 'Atteint',
      xpThresholdPlus: 'et +',
      celebrationTitle: 'Félicitations ! Tu es certifié VIBEUR',
      celebrationSubtitle: 'Tu as franchi le palier ultime sur SIDEQUEST et débloqué le rang suprême.',
      celebrationBadgeNotice: 'Ton badge lumineux VIBEUR Certifié s’affiche désormais à côté de ton nom sur tout VIBE.',
      celebrationCta: 'Continuer l’aventure',
      ranksPage: {
        title: 'Rangs & Progression SIDEQUEST',
        subtitle: 'Consulte les 7 rangs officiels, ton palier actuel, les récompenses de progression et les conditions exactes pour passer au rang supérieur.',
        backToQuests: 'Retour à SIDEQUEST',
        currentRankCardTitle: 'Ton rang actuel',
        nextRankCardTitle: 'Objectif : prochain rang',
        conditionsHeading: 'Conditions pour atteindre le prochain rang',
        rewardsHeading: 'Récompenses débloquées',
        allRanksTitle: 'Les 7 rangs officiels SIDEQUEST',
        allRanksSubtitle: 'Les seuils sont synchronisés en direct avec ton profil, le classement et la console d’administration.',
        thresholdLabel: 'Seuil d’XP',
        rangeLabel: 'Plage',
        xpToReachPrefix: 'Encore',
        unlockedStatus: 'Palier atteint',
        currentStatus: 'Rang actuel',
        lockedStatus: 'À débloquer',
        maxRankReachedTitle: 'Rang suprême VIBEUR atteint !',
        maxRankReachedDesc: 'Tu as débloqué tous les rangs SIDEQUEST ainsi que toutes les récompenses associées.',
        easyQuestsEquivalent: 'quêtes Faciles (+5 XP)',
        grandQuestsEquivalent: 'grands défis (+25 XP)',
        extremeQuestsEquivalent: 'défis Extrêmes (+50 XP)',
        orPostsEquivalent: 'ou publications VIBE (+25 XP, max 100 XP/jour)',
        totalXpLabel: 'XP cumulés',
        progressToNextLabel: 'Progression du palier',
        xpOnlyNotice: 'Les rangs et la certification VIBEUR dépendent uniquement de tes XP réels (distincts des Points VIBE).',
      },
      collective: {
        badge: 'Quête collective',
        cadences: {
          daily: 'Collective · Quotidienne',
          weekly: 'Collective · Hebdo',
          event: 'Collective · Événement',
        },
        invitesBannerTitle: 'Invitations d’équipe en attente',
        invitesBannerSubtitle: 'Des membres de tes communautés t’ont invité à rejoindre une mission collective.',
        invitedByLabel: 'Invité(e) par',
        acceptInvite: 'Rejoindre l’équipe',
        declineInvite: 'Décliner',
        inviteAcceptedToast: 'Tu as rejoint l’équipe collective !',
        inviteDeclinedToast: 'Invitation déclinée.',
        joinTeam: 'Rejoindre l’équipe',
        teamJoinedToast: 'Bienvenue dans l’équipe ! Tu peux maintenant contribuer.',
        teamFullError: 'Cette équipe a déjà atteint la limite de membres.',
        collectiveProgressLabel: 'Progression collective',
        teamNameLabel: 'Équipe',
        participantsTitle: 'Participants de l’équipe',
        captainRole: 'Capitaine',
        memberRole: 'Membre',
        eligibleBadge: 'Éligible XP',
        needsContributionBadge: '1+ contribution requise',
        rewardedBadge: 'XP distribués',
        contributionsCountSuffix: 'contrib.',
        inviteSectionTitle: 'Inviter des membres de mes communautés',
        inviteSelectPlaceholder: 'Choisir un membre à inviter…',
        inviteButton: 'Envoyer l’invitation',
        inviteSentToast: 'Invitation envoyée au membre sélectionné !',
        pendingInviteTag: 'Invitation en attente',
        noEligibleCandidates: 'Tous les membres disponibles de cette communauté sont déjà invités ou dans l’équipe.',
        contributeTitle: 'Contribuer à l’objectif collectif',
        contributeSubtitle: 'Chaque contribution enregistre une preuve horodatée et un code de vérification unique.',
        proofTypeLabel: 'Type de contribution vérifiable',
        proofTypes: {
          milestone_log: 'Jalon réalisé',
          creative_note: 'Note créative / extrait',
          community_post: 'Rendu communautaire',
        },
        proofSummaryLabel: 'Description vérifiable de ta contribution',
        proofSummaryPlaceholder: 'Ex. Piste basse enregistrée à 92 BPM + export validé avec l’équipe…',
        stepsDeltaLabel: 'Avancement apporté',
        submitContribution: 'Enregistrer ma contribution',
        contributionAddedToast: 'Contribution vérifiée ajoutée à l’objectif collectif !',
        verifiedLogTitle: 'Journal des contributions vérifiées',
        verifiedLogEmpty: 'Aucune contribution vérifiée pour le moment — sois le premier membre à lancer la mission.',
        verificationCodePrefix: 'Code vérif.',
        validateTeamBtn: 'Valider la mission & distribuer les XP',
        rewardsDistributedToast: 'Mission collective validée ! Récompenses XP distribuées une seule fois aux contributeurs.',
        rewardsAlreadyLocked: 'Récompenses déjà distribuées une seule fois à tous les contributeurs vérifiés.',
        objectiveIncompleteLock: 'Atteins 100% de l’objectif collectif avant de valider la mission.',
        noVerifiedContributorsLock: 'Au moins un membre doit enregistrer une contribution vérifiable.',
        discussionTitle: 'Espace de discussion de la mission',
        discussionSubtitle: 'Coordonnez vos étapes et partagez vos retours en direct avec l’équipe.',
        discussionEmpty: 'Aucun message dans l’espace d’équipe. Lance la coordination ci-dessous !',
        discussionPlaceholder: 'Écrire un message à l’équipe…',
        sendMessageBtn: 'Envoyer',
        joinToParticipateHint: 'Rejoins cette équipe collective pour contribuer, inviter des membres et discuter.',
      },
      leaderboard: {
        title: 'Classement SIDEQUEST',
        subtitle: 'Compare ta progression sur la période choisie avec tes amis, ta communauté et tout VIBE.',
        scopesAriaLabel: 'Type de classement SIDEQUEST',
        periodsAriaLabel: 'Période du classement',
        communityFilterAriaLabel: 'Filtrer par communauté',
        scopes: {
          friends: 'Entre amis',
          community: 'Ma communauté',
          global: 'Général VIBE',
        },
        periods: {
          today: 'Aujourd’hui',
          week: 'Cette semaine',
          month: 'Ce mois-ci',
          all: 'Depuis toujours',
        },
        periodRuleHint: 'Trié strictement par XP gagnés sur la période sélectionnée.',
        allTimeRuleHint: 'Trié par XP cumulés depuis le début.',
        allMyCommunities: 'Toutes mes communautés',
        participantsSuffix: 'classés',
        yourPositionTitle: 'Ta position actuelle',
        yourPositionNotRanked: 'Tu n’apparais pas encore dans ce classement.',
        podiumFirst: '1er',
        podiumSecond: '2e',
        podiumThird: '3e',
        colPosition: 'Position',
        colMember: 'Membre',
        colRank: 'Rang',
        colPeriodXp: 'XP sur la période',
        colAllTimeXp: 'XP totaux',
        totalXpPrefix: 'Total :',
        youBadge: 'Toi',
        friendBadge: 'Ami(e)',
        loadingLabel: 'Calcul du classement en cours…',
        emptyFriendsTitle: 'Aucun ami classé pour le moment',
        emptyFriendsDesc: 'Ajoute des créatifs en ami ou accomplis des quêtes pour lancer le défi entre amis.',
        emptyCommunityTitle: 'Aucune communauté active',
        emptyCommunityDesc: 'Rejoins au moins une communauté dans VIBE pour comparer ta progression avec ses membres.',
        emptyGlobalTitle: 'Aucun membre classé',
        emptyGlobalDesc: 'Valide une quête SIDEQUEST pour inaugurer le classement.',
        guestPrivateTitle: 'Classement réservé aux membres connectés',
        guestPrivateDesc: 'Connecte-toi ou choisis un profil pour consulter le classement entre amis et par communauté.',
        errorLoad: 'Impossible de charger le classement SIDEQUEST pour le moment.',
        retryBtn: 'Réessayer',
      },
    },
    vibe: {
      title: 'VIBE',
      subtitle: 'Découvre tes communautés et partage tes moments créatifs.',
      newPost: 'Publier',
      allCommunities: 'Toutes les communautés',
      yourInterests: 'Mes centres d’intérêt',
      communitiesTitle: 'Communautés à découvrir',
      join: 'Rejoindre',
      joined: 'Membre',
      members: 'membres',
      commentSingular: 'Commentaire',
      comments: 'Commentaires',
      addComment: 'Commenter',
      postComment: 'Envoyer',
      commentPlaceholder: 'Ajouter un commentaire bienveillant...',
      report: 'Signaler',
      blockUser: 'Bloquer',
      blockedBanner: 'Tu as bloqué cet utilisateur.',
      unblock: 'Débloquer',
      emptyFeedTitle: 'Aucune publication affichée',
      emptyFeedDesc: 'Change de filtre ou publie le premier post dans cette communauté.',
      resetFilters: 'Réinitialiser les filtres',
      composerPlaceholder: 'Partage une idée, un projet ou un moment avec ta communauté...',
      selectCommunity: 'Choisir une communauté',
      publish: 'Publier maintenant',
      trendingCommunities: 'Communautés tendance',
      featuredSessionLabel: 'Session studio en vedette',
      liveChatTitle: 'LIVE CHAT',
      chatPlaceholder: 'Envoyer un message...',
      chatEmpty: 'Sois la première personne à réagir à cette session.',
      playPreview: 'Écouter l’extrait audio',
      pausePreview: 'Mettre en pause l’extrait',
      muteAudio: 'Couper le son',
      unmuteAudio: 'Activer le son',
      feedSectionTitle: 'Fil de la communauté',
      filterForYou: 'Pour toi',
      filterMyCommunities: 'Mes communautés',
      filterTrending: 'Tendances',
      attachPhoto: 'Photo',
      attachAudio: 'Audio',
      attachPoll: 'Sondage',
      attachQuest: 'Lier une Sidequest',
      photoChoiceLabel: 'Choisir un visuel studio',
      photoPresetSynth: 'Session Synthé',
      photoPresetArt: 'Atelier Visuel',
      photoPresetBuilders: 'Open Builders',
      audioTitlePlaceholder: 'Titre de la boucle (ex. Midnight Tape)',
      audioBpmLabel: 'BPM',
      pollOptionAPlaceholder: 'Option A (ex. Version acoustique)',
      pollOptionBPlaceholder: 'Option B (ex. Remix synthwave)',
      selectQuestLabel: 'Sidequest liée',
      noQuestOption: 'Aucune quête liée',
      xpRewardBadge: 'XP',
      votesLabel: 'votes',
      pollVotedLabel: 'Vote pris en compte',
      hideComments: 'Masquer les commentaires',
      showComments: 'Voir les commentaires',
      reactions: {
        spark: 'Cœur',
        clap: 'Bravo',
        fire: 'Feu',
      },
    },
    unfiltered: {
      title: 'UNFILTERED',
      subtitle: 'Questions du jour, sondages en direct et débats modérés.',
      qotdLabel: 'Question du jour',
      pollsTitle: 'Sondages actifs',
      pollsSectionHeading: 'Sondages & Question du jour',
      pollsFilterAriaLabel: 'Filtrer les sondages',
      filterAll: 'Tous',
      filterActive: 'Actifs',
      filterClosed: 'Terminés',
      activePollTag: 'Sondage actif',
      closedBadge: 'Sondage terminé',
      closedNotice: 'Sondage clôturé — les votes sont fermés, résultats finaux affichés.',
      hiddenResultsNotice: 'Résultats masqués jusqu’à ton vote pour éviter tout biais.',
      openResultsNotice: 'Résultats en direct · Clique sur une réponse pour enregistrer ton vote unique.',
      yourVoteTag: 'Ton vote',
      leadingOptionTag: 'En tête',
      signInToVote: 'Connecte-toi ou choisis un profil pour voter sur ce sondage.',
      alreadyVotedError: 'Tu as déjà voté sur ce sondage (un seul vote autorisé).',
      voteError: 'Impossible d’enregistrer ton vote pour le moment.',
      submittingVote: 'Enregistrement…',
      emptyPolls: 'Aucun sondage dans cette catégorie.',
      byCreator: 'Par',
      allCategories: 'Toutes catégories',
      categoryFilterAriaLabel: 'Filtrer par catégorie',
      discussionsTitle: 'Discussions ouvertes',
      totalVotes: 'votes',
      voted: 'Vote enregistré — un seul vote par membre',
      votePrompt: 'Clique sur une option pour voter',
      moderatedLabel: 'Espace modéré',
      matureBadge: '18-30 ans',
      minorGatedTitle: 'Contenu réservé aux 18-30 ans',
      minorGatedDesc: 'Conformément à la protection des 15-17 ans, cette discussion sensible est masquée pour ton compte.',
      shareOpinion: 'Partager mon avis',
      opinionPlaceholder: 'Exprime ton point de vue de façon constructive...',
      newDiscussion: 'Lancer un débat',
      newOpenDiscussion: 'Nouvelle discussion',
      report: 'Signaler',
      emptyDiscussions: 'Aucune discussion active pour ton profil.',
      sortAriaLabel: 'Trier les discussions',
      sortRecent: 'Plus récents',
      sortPopular: 'Plus populaires',
      sortActive: 'Plus actifs',
      followDiscussion: 'Suivre',
      followingDiscussion: 'Suivie',
      followToastOn: 'Discussion suivie — tu seras notifié(e) des nouvelles réponses.',
      followToastOff: 'Suivi de la discussion retiré.',
      replyAction: 'Répondre',
      replyPlaceholder: 'Écris une réponse constructive...',
      sendReply: 'Répondre',
      editComment: 'Modifier',
      saveComment: 'Enregistrer',
      deleteComment: 'Supprimer',
      editedTag: 'modifié',
      hideContent: 'Masquer',
      blockAuthor: 'Bloquer',
      hiddenToast: 'Contenu masqué de ton fil UNFILTERED.',
      blockedToast: 'Membre bloqué — ses messages sont désormais masqués.',
      commentDeletedToast: 'Commentaire supprimé.',
      commentUpdatedToast: 'Commentaire modifié.',
      loadMoreDiscussions: 'Charger plus de discussions',
      loadingDiscussions: 'Chargement des discussions…',
      remainingLabel: 'restantes',
      signInToInteract: 'Connecte-toi ou choisis un profil pour participer aux discussions.',
      noCommentsYet: 'Aucun commentaire pour le moment — lance la conversation !',
      showThreadReplies: 'Voir les réponses',
      hideThreadReplies: 'Masquer les réponses',
      moderationMenuAria: 'Contrôles de modération',
      discussionCategoriesLabel: 'Catégories',
      allDiscussionCategories: 'Toutes',
      debateFilterAll: 'Tous les débats',
      debateFilterTrending: 'Tendances',
      debateFilterRecent: 'Récents',
      debateFilterMostCommented: 'Les plus commentés',
      debateFilterDailyQuestion: 'Questions du jour',
      dailyQuestionBadge: 'Question du jour',
      emptyFilteredDiscussions: 'Aucun débat trouvé pour cette catégorie ou ce filtre.',
      resetDiscussionFilters: 'Réinitialiser les filtres',
    },
    discover: {
      title: 'Découvrir',
      subtitle: 'Trouve des communautés créatives, événements, membres et quêtes adaptés à ton univers.',
      searchPlaceholder: 'Rechercher une communauté, un membre, un thème, une quête ou un événement...',
      searchLabel: 'Recherche dynamique dans Découvrir',
      clearSearch: 'Effacer la recherche',
      allCategories: 'Tous les thèmes',
      categories: {
        creative: 'Création',
        music: 'Musique',
        tech: 'Tech',
        sport: 'Sport',
        culture: 'Culture',
      },
      featuredQuestsTitle: 'Défis en vedette',
      creatorsTitle: 'Créateurs actifs',
      openFeed: 'Voir le fil',
      openQuests: 'Voir les quêtes',
      noResults: 'Aucun résultat pour cette recherche.',
      searchEmptyTitle: 'Aucun résultat trouvé',
      searchEmptyDesc: 'Essaie un autre mot-clé, vérifie l’orthographe ou réinitialise la recherche.',
      resetSearchBtn: 'Réinitialiser la recherche',
      searchingLabel: 'Recherche en cours…',
      suggestionsTitle: 'Suggestions pertinentes',
      recentSearchesTitle: 'Recherches récentes',
      clearHistoryBtn: 'Tout effacer',
      removeHistoryAria: 'Supprimer cette recherche récente',
      searchResultsTitle: 'Résultats classés par pertinence',
      resultsGroups: {
        communities: 'Communautés',
        users: 'Utilisateurs',
        themes: 'Thèmes',
        quests: 'Quêtes',
        events: 'Événements',
      },
      entityBadges: {
        community: 'Communauté',
        user: 'Membre',
        theme: 'Thème',
        quest: 'Quête',
        event: 'Événement',
      },
      activeRecentSuffix: 'actifs récemment',
      privacy: {
        public: 'Publique',
        request_to_join: 'Sur demande',
        private: 'Privée',
      },
      viewCommunity: 'Voir la communauté',
      backToDiscover: 'Retour à Découvrir',
      joinBlockedGuest: 'Connecte-toi ou choisis un profil pour rejoindre une communauté.',
      sections: {
        recommendedTitle: 'Recommandé pour toi',
        recommendedSubtitle: 'Basé sur tes centres d’intérêt, tes actions récentes et ton cercle — sans communautés déjà rejointes.',
        popularTitle: 'Communautés populaires',
        popularSubtitle: 'Les espaces les plus suivis sur VIBE.',
        newTitle: 'Nouvelles communautés',
        newSubtitle: 'Lancements récents à explorer dès maintenant.',
        activeTitle: 'Communautés actives',
        activeSubtitle: 'Où les échanges, publications et événements battent leur plein.',
        friendsTitle: 'Communautés de tes amis',
        friendsSubtitle: 'Les communautés rejointes par les membres de ton cercle.',
      },
      reasons: {
        interest_match: 'Selon tes centres d’intérêt',
        activity_affinity: 'Selon tes interactions récentes',
        friend_circle: 'Rejoint par tes amis',
        fresh_pick: 'Découverte du moment',
      },
      friendsJoinedPrefix: 'Amis membres :',
      refreshRecommendations: 'Renouveler les suggestions',
      loadMoreCommunities: 'Charger plus',
      loadingMore: 'Chargement…',
      emptyRecommended: 'Tu as déjà rejoint toutes les communautés adaptées à cette catégorie !',
      emptyFriendsSection: 'Connecte-toi avec des amis ou élargis ta catégorie pour voir leurs communautés.',
      emptyCategorySection: 'Aucune communauté disponible dans cette catégorie pour le moment.',
      minorSafeFilterNotice: 'Bouclier 15-17 actif : les communautés et événements 18+ sont filtrés automatiquement.',
      detail: {
        membersStat: 'Membres',
        activeRecentStat: 'Actifs récemment',
        postsStat: 'Publications récentes',
        eventsStat: 'Événements à venir',
        recentPostsTitle: 'Publications récentes',
        recentPostsEmpty: 'Aucune publication récente dans cette communauté pour le moment.',
        upcomingEventsTitle: 'Événements à venir',
        upcomingEventsEmpty: 'Aucun événement planifié pour le moment.',
        activeQuestsTitle: 'Quêtes associées',
        activeQuestsEmpty: 'Aucune quête active liée à cette communauté.',
        rsvpJoin: 'Je participe',
        rsvpGoing: 'Inscrit(e)',
        rsvpSignInHint: 'Connecte-toi pour confirmer ta participation.',
        attendeesSuffix: 'participants',
        openQuestInSidequest: 'Ouvrir dans SIDEQUEST',
        forbiddenMinorTitle: 'Espace réservé aux 18-30 ans',
        forbiddenMinorDesc: 'Cette communauté n’est pas accessible sous la protection des mineurs (15-17 ans).',
        notFoundTitle: 'Communauté introuvable',
        loadingDetail: 'Chargement de la communauté…',
      },
      events: {
        sectionTitle: 'Événements des communautés',
        sectionSubtitle:
          'Événements en ligne, concours créatifs, défis collectifs, ateliers et rencontres encadrées.',
        publishBtn: 'Publier un événement',
        publishCommunityHint: 'Rejoins d’abord une communauté pour y publier un événement.',
        allTypes: 'Tous les événements',
        types: {
          online_event: 'Événement en ligne',
          creative_contest: 'Concours créatif',
          collective_challenge: 'Défi collectif',
          workshop: 'Atelier',
          supervised_meetup: 'Rencontre encadrée',
        },
        participateBtn: 'Participer',
        participatingBtn: 'Inscrit(e)',
        viewDetailsBtn: 'Détails',
        organizedByPrefix: 'Organisé par',
        participantsSuffix: 'participants',
        timezoneLabel: 'Fuseau horaire',
        locationLabel: 'Lieu public ou en ligne',
        privacyNoticeShort: 'Lieu public ou studio en ligne uniquement — aucune adresse privée exposée.',
        emptyFiltered: 'Aucun événement ne correspond à ce filtre pour le moment.',
        loadMoreEvents: 'Voir plus d’événements',
        loadingEvents: 'Chargement des événements…',
        remindersBarTitle: 'Rappels & notifications d’événements',
        remindersEmpty: 'Participe à un événement pour activer automatiquement tes rappels.',
        reminderActiveBadge: 'Rappel actif',
        reminderLeadOptions: {
          m15: '15 min avant',
          h1: '1 h avant',
          h24: '24 h avant',
        },
        markAllEventsRead: 'Tout marquer lu',
        detail: {
          backToDiscover: 'Retour à Découvrir',
          backToCommunity: 'Retour à la communauté',
          loading: 'Chargement de l’événement…',
          notFoundTitle: 'Événement introuvable',
          forbiddenMinorTitle: 'Événement réservé aux 18-30 ans',
          forbiddenMinorDesc:
            'Cet événement est protégé par le bouclier mineurs (15-17 ans) et n’est pas accessible.',
          dateAndTimeTitle: 'Date, heure et fuseau horaire',
          timezoneExplicitLabel: 'Fuseau horaire officiel',
          safeLocationTitle: 'Lieu encadré / espace virtuel',
          supervisionTitle: 'Encadrement & sécurité',
          privacyGuardNotice:
            'Protection vie privée active : aucune adresse personnelle, code d’accès ni coordonnée GPS privée n’est publiée.',
          organizerTitle: 'Communauté organisatrice',
          openCommunityBtn: 'Voir la communauté',
          joinCommunityNotice: 'Rejoins cette communauté pour publier ou suivre ses prochains rendez-vous.',
          attendeesTitle: 'Participants inscrits',
          noAttendeesYet: 'Sois le premier membre à confirmer ta participation !',
          remindersTitle: 'Rappels & notifications',
          remindersDesc:
            'Reçois une alerte dans tes notifications VIBE avant le début de l’événement.',
          reminderToggleLabel: 'Activer le rappel automatique',
          reminderLeadLabel: 'Délai du rappel',
          reminderScheduledPrefix: 'Rappel programmé :',
          reminderSendTestBtn: 'Envoyer un rappel maintenant',
          reminderSentToast: 'Rappel envoyé dans tes notifications VIBE !',
          reminderSavedToast: 'Préférences de rappel enregistrées.',
          notificationsTitle: 'Historique des notifications liées',
          notificationsEmpty: 'Aucune notification enregistrée pour cet événement.',
          signInReminderHint: 'Connecte-toi ou sélectionne un profil pour gérer tes rappels.',
        },
        publishModal: {
          title: 'Publier un événement communautaire',
          subtitle:
            'Partage un atelier, concours ou rendez-vous sécurisé avec les membres de ta communauté.',
          closeAria: 'Fermer la fenêtre de publication',
          noCommunityJoinedTitle: 'Aucune communauté rejointe',
          noCommunityJoinedDesc:
            'Rejoins d’abord une communauté dans Découvrir pour pouvoir publier un événement.',
          communityLabel: 'Communauté organisatrice',
          eventTypeLabel: 'Format de l’événement',
          titleLabel: 'Titre de l’événement',
          titlePlaceholder: 'ex. Atelier sérigraphie & fanzine collectif',
          descriptionLabel: 'Description détaillée',
          descriptionPlaceholder:
            'Explique le programme, le matériel utile et comment les membres peuvent participer...',
          dateLabel: 'Date',
          timeLabel: 'Heure de début',
          timezoneLabel: 'Fuseau horaire',
          durationLabel: 'Durée (heures)',
          durationHoursSuffix: 'h',
          locationLabel: 'Lieu public ou espace en ligne sécurisé',
          locationPlaceholder: 'ex. En ligne · Studio VIBE ou Médiathèque Jean-Macé (public)',
          locationPrivacyHint:
            'Indique uniquement un espace en ligne ou un lieu culturel public. Les adresses de rue, numéros d’appartement, digicodes, codes postaux et coordonnées GPS sont bloqués.',
          coverLabel: 'Visuel de couverture',
          adultOnlyLabel: 'Réservé aux 18-30 ans',
          adultOnlyHint: 'Masqué automatiquement pour les comptes mineurs (15-17 ans).',
          cancelBtn: 'Annuler',
          submitBtn: 'Publier l’événement',
          submittingBtn: 'Publication…',
          publishedToast: 'Événement publié et membres notifiés !',
          errors: {
            communityRequired: 'Sélectionne une communauté organisatrice.',
            titleRequired: 'Ajoute un titre pour l’événement.',
            titleTooShort: 'Le titre doit contenir entre 5 et 110 caractères.',
            descriptionRequired: 'Ajoute une description pour présenter l’événement.',
            descriptionTooShort: 'La description doit contenir entre 15 et 600 caractères.',
            unsafeContactInfo: 'Ne publie pas d’e-mail, de numéro ni de lien privé.',
            invalidDateTime: 'Saisis une date et une heure valides.',
            eventInPast: 'La date de l’événement doit être dans le futur.',
            invalidTimezone: 'Sélectionne un fuseau horaire IANA valide.',
            locationRequired: 'Précise un lieu public ou un espace en ligne.',
            unsafePrivateLocation:
              'Lieu refusé pour protéger la vie privée : aucune adresse privée, numéro de rue, appartement, digicode, code postal, GPS ou lien privé autorisé.',
            invalidImage: 'Sélectionne un visuel de couverture valide.',
            minorCannotPublish18Plus: 'Les comptes 15-17 ans ne peuvent pas publier d’événement 18+.',
            notCommunityMember: 'Tu dois rejoindre cette communauté pour y publier un événement.',
            forbiddenMinor: 'Action non autorisée sous le bouclier mineurs (15-17 ans).',
            notFound: 'Communauté introuvable.',
            generic: 'Impossible de publier cet événement pour le moment.',
          },
        },
      },
    },
    profile: {
      title: 'Mon Profil',
      subtitle: 'Identité, centres d’intérêt et garde-fous de sécurité.',
      ageSafetyTitle: 'Sécurité & Protection par âge',
      minorSafetyActive: 'Bouclier Mineur (15-17 ans) activé',
      minorSafetyDesc: 'Messagerie ouverte entre inconnus désactivée. Discussions 18+ masquées automatiquement. Profil visible uniquement par les communautés rejointes.',
      standardSafetyDesc: 'Compte 18-30 ans. Messagerie limitée aux relations mutuelles ou membres de communautés selon tes réglages.',
      dmPolicyLabel: 'Politique de messages directs',
      dmRestricted: 'Bloquée pour les inconnus (Protection 15-17)',
      dmMutuals: 'Amis mutuels uniquement',
      dmCommunity: 'Membres des mêmes communautés',
      interestsTitle: 'Centres d’intérêt',
      interestsHint: 'Sélectionne au moins 2 thèmes pour personnaliser ton fil VIBE.',
      achievementsTitle: 'Succès & Progression',
      blockedUsersTitle: 'Utilisateurs bloqués',
      noBlockedUsers: 'Aucun compte bloqué actuellement.',
      unblockUser: 'Débloquer',
      statsXp: 'XP total',
      statsVibePoints: 'Points VIBE',
      statsQuests: 'Quêtes réussies',
      statsCommunities: 'Communautés',
      openAdminPanel: 'Ouvrir la console Admin',
      editProfileBtn: 'Modifier mon profil',
      customizeTitle: 'Personnaliser mon profil',
      customizeSubtitle:
        'Modifie ta bannière, ton identité et tes centres d’intérêt, puis prévisualise avant d’enregistrer.',
      tabEdit: 'Éditer',
      tabPreview: 'Prévisualiser',
      livePreviewTitle: 'Aperçu en direct',
      previewHint: 'Voici exactement comment ton profil apparaîtra une fois enregistré.',
      bannerSectionLabel: 'Bannière de profil',
      uploadBannerBtn: 'Importer une image',
      resetBannerBtn: 'Utiliser un thème',
      avatarSectionLabel: 'Photo de profil',
      uploadAvatarBtn: 'Changer la photo',
      studioAvatarsLabel: 'Ou choisir un avatar VIBE',
      displayNameLabel: 'Nom affiché',
      usernameLabel: 'Nom d’utilisateur',
      bioLabel: 'Biographie',
      bioPlaceholder:
        'Parle de tes projets, ta vibe créative ou ce que tu explores en ce moment...',
      locationLabel: 'Localisation (facultative)',
      locationPlaceholder: 'ex. Lyon, France ou Bretagne',
      locationPrivacyHint:
        'Ville, région ou pays uniquement — n’indique jamais d’adresse précise ni de code postal.',
      clearLocationAria: 'Effacer la localisation',
      tagsSectionLabel: 'Centres d’intérêt (étiquettes)',
      tagsPlaceholder: 'Ajouter un intérêt (ex. Vinyles)...',
      addTagBtn: 'Ajouter',
      tagsSuggestionsLabel: 'Suggestions rapides',
      tagsLimitHint: 'Jusqu’à 10 étiquettes colorées',
      removeTagAria: 'Retirer',
      saveProfileBtn: 'Enregistrer',
      savingProfileBtn: 'Enregistrement...',
      savedProfileToast: 'Profil mis à jour et enregistré !',
      backToEditBtn: 'Retour à l’édition',
      unsavedChangesBadge: 'Aperçu avant enregistrement',
      errUsernameInvalid:
        'Le nom d’utilisateur doit contenir 3 à 32 caractères (lettres, chiffres, . _ -).',
      errDisplayNameShort: 'Le nom affiché doit contenir au moins 2 caractères.',
      errBioUnsafe:
        'Pour protéger la communauté, évite les e-mails, téléphones ou liens dans ta bio.',
      errPreciseAddress:
        'Indique uniquement une ville, région ou pays (aucune rue, numéro ni code postal).',
      errInvalidImage: 'Format d’image invalide ou fichier trop volumineux.',
      errSaveFailed: 'Impossible d’enregistrer le profil pour le moment. Réessaie.',
      progressionTitle: 'Progression & Niveaux',
      progressionSubtitle: 'Chaque point d’XP provient de tes actions réelles sur SIDEQUEST et VIBE.',
      levelLabel: 'Niveau',
      nextLevelLabel: 'Niveau suivant',
      xpNeededExact: 'XP nécessaires pour atteindre le niveau',
      rankTierPrefix: 'Rang actuel',
      nextRankInPrefix: 'Prochain rang dans',
      xpVsVibeTitle: 'XP vs Points VIBE',
      xpRuleHeading: 'XP — Niveau, Rangs & Classements',
      vibePointsRuleHeading: 'Points VIBE — Engagement communautaire',
      badgesEarnedTitle: 'Badges obtenus',
      badgesToUnlockTitle: 'Badges à débloquer',
      rarityFilterLabel: 'Filtrer par rareté',
      rarityAll: 'Tous',
      rarityRare: 'Rare',
      rarityEpic: 'Épique',
      rarityLegendary: 'Légendaire',
      conditionLabel: 'Condition',
      unlockedLabel: 'Obtenu',
      noBadgesEarned: 'Aucun badge obtenu dans cette catégorie pour le moment.',
      allBadgesUnlocked: 'Incroyable ! Tu as débloqué tous les badges de cette catégorie.',
      historySectionTitle: 'Historique de progression',
      xpHistoryTab: 'Historique XP',
      vibePointsHistoryTab: 'Points VIBE',
      questsHistoryTab: 'Quêtes réussies',
      noXpHistoryTitle: 'Aucun gain d’XP enregistré pour l’instant',
      noXpHistoryDesc: 'Valide une quête SIDEQUEST ou publie sur VIBE pour enregistrer tes premiers XP réels.',
      noVibePointsHistoryTitle: 'Aucun Point VIBE enregistré pour l’instant',
      noVibePointsHistoryDesc: 'Vote sur UNFILTERED, participe aux débats, inscris-toi à un événement ou valide une quête pour gagner des Points VIBE.',
      noQuestsHistoryTitle: 'Aucune quête réussie enregistrée',
      noQuestsHistoryDesc: 'Termine une mission dans SIDEQUEST pour la voir apparaître ici.',
      actionQuestCompleted: 'Quête SIDEQUEST',
      actionCollectiveQuest: 'Quête collective',
      actionPostPublished: 'Publication VIBE',
      actionStarterBonus: 'Bonus d’accueil',
      actionPollVoted: 'Vote UNFILTERED',
      actionDiscussionCreated: 'Débat lancé',
      actionDiscussionCommented: 'Réponse débat',
      actionEventRsvp: 'Inscription événement',
      goToSidequestCta: 'Voir SIDEQUEST',
      goToVibeCta: 'Publier sur VIBE',
      navAriaLabel: 'Sections du profil',
      navTabs: {
        publications: 'Publications',
        activities: 'Activités',
        badges: 'Badges',
        communities: 'Communautés',
      },
      publicationsTitle: 'Mes publications',
      publicationsSubtitle: 'Toutes tes créations et idées partagées dans tes cercles VIBE.',
      newPublicationBtn: 'Nouvelle publication',
      emptyPublicationsTitle: 'Aucune publication pour le moment',
      emptyPublicationsDesc:
        'Partage un projet, un son ou une idée dans une communauté pour voir apparaître tes publications ici.',
      emptyPublicationsCta: 'Créer ma première publication',
      openCommunityFeedBtn: 'Ouvrir le fil',
      activitiesTitle: 'Activités récentes sur VIBE',
      activitiesSubtitle:
        'Tes publications, quêtes SIDEQUEST, commentaires et discussions réels, par ordre chronologique.',
      activityFilters: {
        all: 'Tout',
        post: 'Publications',
        quest: 'Quêtes',
        comment: 'Commentaires',
        discussion: 'Discussions',
      },
      activityBadges: {
        post: 'Publication',
        quest: 'Quête',
        comment: 'Commentaire',
        discussion: 'Discussion',
      },
      emptyActivitiesTitle: 'Aucune activité enregistrée',
      emptyActivitiesDesc:
        'Commence par publier sur VIBE, commenter un post ou valider une quête SIDEQUEST pour suivre ton parcours ici.',
      emptyFilteredActivities: 'Aucune activité dans cette catégorie pour le moment.',
      viewInAppBtn: 'Voir',
      communitiesTitle: 'Communautés rejointes',
      communitiesSubtitle: 'Les cercles créatifs que tu suis actuellement sur VIBE.',
      discoverCommunitiesCta: 'Découvrir des communautés',
      leaveCommunityBtn: 'Quitter',
      emptyCommunitiesTitle: 'Aucune communauté rejointe',
      emptyCommunitiesDesc:
        'Explore les cercles créatifs sur VIBE pour rejoindre des communautés qui correspondent à tes centres d’intérêt.',
      membersCountLabel: 'membres',
      minorSafeTag: 'Sécurisé 15-30',
      safety: {
        sectionTitle: 'Sécurité & Protection',
        sectionSubtitle:
          'Contrôle précisément ta confidentialité, tes interactions et tes alertes. Chaque règle est vérifiée et appliquée côté serveur.',
        minorProtectionBadge: 'Protection 15–17 ans active',
        adultProtectionBadge: 'Espace 18–30 ans',
        minorBannerTitle: 'Protection renforcée des mineurs (15–17 ans)',
        minorBannerDesc:
          'Les options publiques et les échanges privés avec des adultes (18–30 ans) sont verrouillés côté serveur et ne peuvent pas être contournés.',
        crossAgeRuleNote:
          'Règle VIBE intangible : aucun message privé n’est autorisé entre un compte mineur (15–17 ans) et un compte adulte (18–30 ans).',
        lockedForMinors: 'Verrouillé 15–17',
        savingLabel: 'Enregistrement…',
        savedToast: 'Paramètres de sécurité enregistrés.',
        minorBlockedToast:
          'Action bloquée : cette option est incompatible avec la protection des mineurs (15–17 ans).',
        errorToast: 'Impossible d’enregistrer ce paramètre pour le moment.',
        privacyGroupTitle: 'Confidentialité & interactions',
        profileVisibilityLabel: 'Qui peut consulter ton profil',
        profileVisibilityHint: 'Définit qui peut voir ta bio, tes statistiques et ta bannière.',
        dmPolicyLabel: 'Qui peut t’envoyer des messages privés',
        dmPolicyHint: 'Toujours filtré selon les règles d’âge entre 15–17 et 18–30 ans.',
        commentPolicyLabel: 'Qui peut commenter tes publications',
        commentPolicyHint: 'Appliqué directement à chaque tentative de commentaire.',
        communitiesVisibilityLabel: 'Visibilité des communautés rejointes',
        communitiesVisibilityHint: 'Choisis qui peut voir la liste de tes cercles créatifs.',
        options: {
          public: 'Public',
          everyone: 'Tout le monde',
          community_members: 'Membres communs',
          mutuals_only: 'Amis uniquement',
          restricted_minor: 'Amis 15–17 uniquement',
          private: 'Privé (moi seul)',
          nobody: 'Personne',
        },
        notificationsTitle: 'Contrôle des notifications',
        notificationsSubtitle: 'Active uniquement les alertes utiles à ton rythme sur VIBE.',
        notifMessagesLabel: 'Messages privés',
        notifMessagesDesc: 'Alerte lors d’un nouveau message autorisé.',
        notifCommentsLabel: 'Commentaires',
        notifCommentsDesc: 'Alerte quand un membre répond à tes publications.',
        notifQuestsLabel: 'Quêtes SIDEQUEST',
        notifQuestsDesc: 'Rappels de progression et validation de quêtes.',
        notifCommunityLabel: 'Vie des communautés',
        notifCommunityDesc: 'Nouveautés et discussions dans tes cercles rejoints.',
        blockedSectionTitle: 'Utilisateurs bloqués',
        blockedSectionSubtitle:
          'Un compte bloqué ne peut plus t’envoyer de message, commenter tes publications ni voir ton profil.',
        blockPickerLabel: 'Bloquer un membre',
        blockPickerPlaceholder: 'Choisir un membre…',
        blockUserBtn: 'Bloquer',
        blockedToast: 'Utilisateur bloqué et synchronisé.',
        unblockedToast: 'Utilisateur débloqué.',
        noMoreMembersToBlock: 'Aucun autre membre disponible à bloquer.',
        reportSectionTitle: 'Signaler un comportement',
        reportSectionSubtitle:
          'Tu rencontres un problème ou un comportement suspect ? Envoie un signalement sécurisé à la modération.',
        reportTargetLabel: 'Membre ou situation à signaler',
        reportGeneralOption: 'Autre comportement ou sécurité générale',
        reportActionBtn: 'Signaler',
        reportsSubmittedLabel: 'signalements transmis',
      },
    },
    admin: {
      title: 'Espace Administration & Modération',
      subtitle: 'Gouvernance communautaire, traitement des signalements et sécurité.',
      demoWarning: 'Simulation locale : en production, cet espace exige un rôle vérifié côté serveur.',
      accessDeniedTitle: 'Accès réservé aux modérateurs et administrateurs',
      accessDeniedDesc: 'Ton profil démo actuel est un membre standard. Change de profil démo pour inspecter la console admin.',
      switchToAdmin: 'Passer au profil Admin (Sora)',
      sectionsAriaLabel: 'Sections administration',
      tabs: {
        overview: 'Vue d’ensemble',
        reports: 'Signalements',
        users: 'Utilisateurs',
        content: 'Contenus & Quêtes',
        ranks: 'Rangs SIDEQUEST',
        logs: 'Historique',
      },
      ranksConfig: {
        title: 'Configuration des seuils de rangs SIDEQUEST',
        subtitle: 'Ajuste les seuils d’XP de chaque rang. Les nouveaux paliers s’appliquent immédiatement au profil, à SIDEQUEST et aux classements.',
        bronzeLockedHint: 'Palier de départ fixe (0 XP)',
        minXpLabel: 'Seuil minimum (XP)',
        rangePreviewLabel: 'Plage active',
        saveBtn: 'Enregistrer les seuils',
        savingBtn: 'Enregistrement…',
        resetBtn: 'Réinitialiser par défaut',
        savedToast: 'Seuils de rangs enregistrés et synchronisés !',
        resetToast: 'Seuils par défaut restaurés.',
        forbiddenError: 'Action réservée à un administrateur vérifié.',
        saveError: 'Impossible d’enregistrer les seuils de rangs.',
        errInvalidNumber: 'Chaque seuil doit être un entier positif ou nul.',
        errBronzeZero: 'Le seuil du rang Bronze doit rester à 0 XP.',
        errMustAscend: 'Chaque rang doit avoir un seuil strictement supérieur au rang précédent.',
        errTooHigh: 'Le seuil maximal autorisé est 1 000 000 XP.',
      },
      kpiUsers: 'Comptes actifs',
      kpiPendingReports: 'Signalements en attente',
      kpiQuestsActive: 'Quêtes actives',
      kpiPollsVotes: 'Votes enregistrés',
      pendingReportsTitle: 'File de modération',
      noPendingReports: 'Aucun signalement en attente de traitement.',
      hideContent: 'Masquer le contenu',
      dismissReport: 'Classer sans suite',
      suspendUser: 'Suspendre',
      unsuspendUser: 'Réactiver',
      suspendedBadge: 'Suspendu',
      restoreContent: 'Restaurer',
      archiveQuest: 'Archiver',
      statusArchived: 'Archivée',
      statusActive: 'Active',
      deletedContentTitle: 'Contenus masqués / supprimés',
      noDeletedContent: 'Aucun contenu masqué pour le moment.',
      auditLogTitle: 'Journal des actions de modération',
      communitiesManage: 'Gestion des communautés',
      questsManage: 'Gestion des missions',
      communitySafety: {
        minorSafe: 'Sécurisé 15-30',
        adultOnly: '18+',
      },
      targetTypes: {
        post: 'Publication',
        discussion: 'Discussion',
        comment: 'Commentaire',
        poll: 'Sondage',
        user: 'Utilisateur',
      },
      logReasons: {
        dismissed: 'Aucune infraction avérée',
        suspended: 'Suspension préventive (Démo)',
        unsuspended: 'Réactivation du compte',
        restored: 'Restauré par modérateur',
        archived: 'Archivée par modération',
        unarchived: 'Réactivée',
        seedVerified: 'Vérifié conforme aux règles de courtoisie UNFILTERED.',
      },
    },
    modals: {
      createTitle: 'Créer sur VIBE',
      tabPost: 'Publication',
      tabQuest: 'Quête',
      tabPoll: 'Sondage',
      tabDiscussion: 'Débat',
      pollCreatorTitle: 'Nouveau sondage UNFILTERED',
      pollQuestionLabel: 'Question du sondage',
      pollQuestionPlaceholder: 'Ex : Quel format préfères-tu pour les ateliers créatifs du jeudi ?',
      pollContextLabel: 'Précision ou contexte (optionnel)',
      pollContextPlaceholder: 'Explique brièvement l’objectif ou le contexte de ce sondage...',
      pollOptionsLabel: 'Réponses possibles (2 à 6)',
      pollOptionPlaceholder: 'Réponse',
      addPollOption: 'Ajouter une réponse',
      removePollOption: 'Supprimer cette réponse',
      pollCategoryLabel: 'Catégorie',
      pollDurationLabel: 'Durée de publication',
      pollVisibilityLabel: 'Visibilité des résultats',
      pollVisibilityAfterVote: 'Après le vote',
      pollVisibilityAfterVoteHint: 'Masque les pourcentages avant le vote pour éviter tout biais.',
      pollVisibilityImmediate: 'Immédiatement',
      pollVisibilityImmediateHint: 'Affiche la progression en direct dès la publication.',
      previewPoll: 'Prévisualiser',
      editPoll: 'Modifier',
      publishPoll: 'Publier le sondage',
      publishingPoll: 'Publication…',
      pollPreviewBanner: 'Aperçu en direct tel qu’il apparaîtra sur UNFILTERED',
      pollPublishedToast: 'Sondage publié sur UNFILTERED !',
      pollCreatorAttribution: 'Publié par',
      pollAntiAbuseHint: 'Protection active : sans liens externes, max 3 sondages / 10 min.',
      questTitleLabel: 'Titre de la quête',
      questDescLabel: 'Résumé de la quête',
      questDetailedDescLabel: 'Description détaillée (page de détails)',
      questDetailedDescPlaceholder: 'Explique le contexte, le déroulé étape par étape et ce que la mission apporte...',
      questScopeLabel: 'Portée',
      questDifficultyLabel: 'Difficulté',
      questCategoryLabel: 'Catégorie',
      questDurationLabel: 'Durée',
      questObjectiveLabel: 'Objectif mesurable',
      questObjectivePlaceholder: 'Ex : 3 croquis réalisés ou 2 photos urbaines',
      questTargetStepsLabel: 'Nombre d’étapes',
      questConditionsLabel: 'Conditions de réussite (1 par ligne)',
      questConditionsPlaceholder: 'Rejoindre la quête\nRéaliser les étapes demandées\nPartager un bilan positif',
      defaultQuestCategory: 'Communauté',
      questModeLabel: 'Format de mission',
      questModeSolo: 'Quête Solo',
      questModeCollective: 'Quête Collective',
      collectiveCadenceLabel: 'Rythme collectif',
      collectiveCommunityLabel: 'Communauté associée',
      collectiveTeamNameLabel: 'Nom de l’équipe',
      collectiveTeamNamePlaceholder: 'Ex. Studio Horizon ou Collectif Synthé',
      collectiveInvitesLabel: 'Inviter des membres de la communauté',
      collectiveNoMembersHint: 'Aucun autre membre disponible dans cette communauté pour le moment.',
      collectiveCreateHint: 'Les membres invités recevront une invitation directe dans SIDEQUEST et pourront contribuer ensemble.',
      discussionCategoryLabel: 'Catégorie du débat',
      discussionTitleLabel: 'Sujet de discussion',
      discussionPromptLabel: 'Question ouverte',
      sensitivityLabel: 'Audience',
      sensitivityStandard: 'Tout public (15-30 ans)',
      sensitivityMature: 'Sujet mature (18-30 ans uniquement)',
      cancel: 'Annuler',
      submit: 'Publier',
      reportTitle: 'Signaler un contenu',
      reportReasonLabel: 'Motif du signalement',
      reportReasons: {
        harassment: 'Harcèlement ou propos irrespectueux',
        spam: 'Spam ou publicité non sollicitée',
        unsafe_minor: 'Risque pour un utilisateur mineur (15-17)',
        misinformation: 'Désinformation manifeste',
      },
      reportDetailsLabel: 'Précisions (optionnel)',
      reportDetailsPlaceholder: 'Explique brièvement pourquoi ce contenu pose problème...',
      sendReport: 'Envoyer le signalement',
    },
    validation: {
      requiredText: 'Ce champ ne peut pas être vide.',
      minLength: 'Écris au moins 8 caractères pour publier.',
      selectCommunity: 'Sélectionne une communauté.',
      questTitleShort: 'Le titre de la quête doit contenir au moins 5 caractères.',
      questObjectiveRequired: 'Décris un objectif mesurable (au moins 3 caractères).',
      questCategoryRequired: 'Choisis une catégorie pour la quête.',
      questConditionsRequired: 'Ajoute au moins une condition pour réussir la mission.',
      collectiveTeamNameRequired: 'Indique un nom d’équipe (au moins 3 caractères).',
      collectiveCommunityRequired: 'Sélectionne une communauté associée.',
      contributionSummaryShort: 'Décris ta contribution vérifiable (au moins 8 caractères).',
      contributionInvalidType: 'Type de contribution invalide.',
      missionMessageShort: 'Écris un message d’au moins 2 caractères.',
      reportSuccess: 'Signalement transmis à l’équipe de modération.',
      unsafeContactInfo:
        'Pour protéger la communauté (15-17 ans inclus), les e-mails, numéros de téléphone et liens externes sont bloqués.',
      rateLimitReached: 'Limite atteinte : maximum 5 publications par minute.',
      dmNotAllowed: 'La messagerie directe avec ce membre est restreinte par les règles de sécurité.',
      commentsRestricted:
        'Les commentaires sur cette publication sont restreints par les paramètres de sécurité de l’auteur.',
      pollQuestionRequired: 'Écris une question pour ton sondage.',
      pollQuestionTooShort: 'La question doit contenir au moins 8 caractères.',
      pollQuestionTooLong: 'La question ne peut pas dépasser 180 caractères.',
      pollContextTooLong: 'Le contexte ne peut pas dépasser 200 caractères.',
      pollOptionsCountInvalid: 'Ajoute entre 2 et 6 réponses possibles.',
      pollOptionEmpty: 'Chaque réponse proposée doit contenir du texte.',
      pollOptionTooLong: 'Chaque réponse est limitée à 80 caractères.',
      pollDuplicateOptions: 'Chaque réponse proposée doit être différente.',
      pollInvalidCategory: 'Choisis une catégorie valide.',
      pollInvalidDuration: 'Choisis une durée de publication valide.',
      pollAbusiveContent:
        'Ce contenu enfreint les règles de bienveillance ou anti-spam de VIBE.',
      pollRateLimitReached:
        'Protection anti-spam : maximum 3 sondages toutes les 10 minutes.',
      pollDuplicateRecent:
        'Tu as déjà publié un sondage identique récemment.',
      pollSignInRequired:
        'Connecte-toi ou choisis un profil pour publier un sondage.',
      commentTooLong: 'Le commentaire ne peut pas dépasser 500 caractères.',
      titleTooShort: 'Le sujet doit contenir au moins 5 caractères.',
      titleTooLong: 'Le sujet ne peut pas dépasser 160 caractères.',
      promptTooShort: 'La question ouverte doit contenir au moins 8 caractères.',
      promptTooLong: 'La question ouverte ne peut pas dépasser 600 caractères.',
    },
    pwa: {
      title: 'Installer sur mobile (PWA)',
      subtitle: 'Teste VIBE en mode application autonome sur Android ou iPhone.',
      installApp: 'Installer l’application',
      installIOS: 'Installer sur iPhone / iPad',
      phoneGuideBtn: 'Exporter sur mon téléphone',
      appUrlLabel: 'Lien de l’application',
      copyLink: 'Copier le lien',
      copied: 'Lien copié',
      close: 'Fermer',
      iosStepsTitle: 'Installer VIBE sur iPhone / Android',
      iosStep1: 'Sur iPhone (Safari) : appuie sur Partager puis « Sur l’écran d’accueil ».',
      iosStep2: 'Sur Android (Chrome) : ouvre le menu ⋮ puis « Installer l’application ».',
      androidHint: 'Ouvre ce lien depuis ton téléphone pour l’ajouter à ton écran d’accueil.',
      offlineNotice: 'Mode hors ligne — Données locales en cache actives.',
      installedLabel: 'Application installée en mode autonome',
      promptTitle: 'Ajouter VIBE à votre écran d’accueil',
      promptDesc: 'Accès direct en plein écran et prise en charge hors ligne.',
      promptCta: 'Installer',
      promptDismiss: 'Masquer la bannière d’installation',
    },
    auth: {
      backdropAlt: 'Jeunes créateurs collaborant ensemble autour d’une table d’atelier',
      createAccount: 'Créer un compte',
      signIn: 'Se connecter',
      continueGuest: 'Continuer en tant qu’invité',
      backToWelcome: 'Retour à l’accueil',
      signInTitle: 'Bon retour sur VIBE',
      signInSubtitle: 'Connecte-toi avec ton identifiant ou choisis un profil démo.',
      quickAccountsLabel: 'Connexion rapide',
      usernameLabel: 'Nom d’utilisateur',
      usernamePlaceholder: 'ex. maya.studio',
      passwordLabel: 'Mot de passe',
      passwordPlaceholder: '••••••••',
      submitSignIn: 'Se connecter',
      registerTitle: 'Rejoins VIBE',
      registerSubtitle: 'Créer ton compte en quelques secondes',
      continueApple: 'Continuer avec Apple',
      continueGoogle: 'Continuer avec Google',
      orDivider: 'Ou',
      emailOrPhoneLabel: 'Email ou numéro de téléphone',
      emailOrPhonePlaceholder: 'Email ou numéro de téléphone',
      submitSignUp: 'S’inscrire',
      alreadyHaveAccount: 'Déjà un compte ?',
      noAccountYet: 'Pas encore de compte ?',
      showPassword: 'Afficher le mot de passe',
      hidePassword: 'Masquer le mot de passe',
      completeProfileTitle: 'Finalise ton profil',
      completeProfileSubtitle: 'Renseigne tes informations pour rejoindre la communauté en toute sécurité.',
      methodPrefix: 'Méthode choisie :',
      methodApple: 'Compte Apple',
      methodGoogle: 'Compte Google',
      methodEmail: 'Email & mot de passe',
      methodPhone: 'Téléphone & mot de passe',
      firstNameLabel: 'Prénom',
      firstNamePlaceholder: 'ex. Camille',
      lastNameLabel: 'Nom',
      lastNamePlaceholder: 'ex. Laurent',
      phoneLabel: 'Numéro de téléphone',
      phonePlaceholder: 'ex. 06 12 34 56 78',
      submitCompleteProfile: 'Terminer l’inscription',
      displayNameLabel: 'Prénom ou pseudo',
      displayNamePlaceholder: 'ex. Camille',
      cityLabel: 'Ville',
      cityPlaceholder: 'ex. Lyon',
      birthDateLabel: 'Date de naissance (15-30 ans)',
      minorShieldAutoNotice: 'Bouclier Mineur (15-17 ans) activé automatiquement à l’inscription.',
      interestsLabel: 'Choisis au moins 2 centres d’intérêt',
      submitRegister: 'Créer mon compte',
      errFirstNameShort: 'Indique ton prénom (au moins 2 caractères).',
      errLastNameShort: 'Indique ton nom (au moins 2 caractères).',
      errPhoneInvalid: 'Indique un numéro de téléphone valide (au moins 8 chiffres).',
      errDisplayNameShort: 'Indique un prénom ou pseudo d’au moins 2 caractères.',
      errUsernameShort: 'Le nom d’utilisateur doit contenir au moins 3 caractères.',
      errUsernameNotFound: 'Aucun compte trouvé pour cet identifiant. Sélectionne un profil ci-dessous ou crée un compte.',
      errContactInvalid: 'Saisis un e-mail ou un numéro de téléphone valide.',
      errPasswordShort: 'Le mot de passe doit contenir au moins 6 caractères.',
      errAgeRange: 'VIBE est réservé aux personnes âgées de 15 à 30 ans.',
      errPickTwoInterests: 'Sélectionne au moins 2 centres d’intérêt.',
      welcomeToast: 'Bienvenue sur VIBE !',
      guestToast: 'Navigation en mode invité activée.',
      signOutBtn: 'Se déconnecter',
      guestModeTag: 'Mode invité',
      signingInGoogle: 'Connexion Google...',
      errGoogleAuth: 'La connexion avec Google a échoué. Réessaie.',
      errGooglePopupClosed: 'Fenêtre de connexion Google fermée.',
      cloudSyncedTag: 'Synchronisé dans le cloud',
      showcaseSubtitle: 'Découvre tes communautés créatives.',
      showcaseFooterText:
        'Rejoins des créatifs, partage tes passions, explore de nouveaux projets.',
      loginHeroTitle: 'Bienvenue sur VIBE',
      loginHeroSubtitle: 'Connecte-toi pour retrouver ta communauté.',
      orContinueEmail: 'ou continuer avec ton email',
      emailAddressLabel: 'Adresse email',
      emailAddressPlaceholder: 'ton.email@exemple.com',
      forgotPassword: 'Mot de passe oublié ?',
      forgotPasswordHint:
        'Astuce démo : saisis maya.studio (ou maya@vibe.fr) ou choisis un profil rapide ci-dessous.',
      continueCta: 'Continuer',
      termsLink: 'Conditions d’utilisation',
      privacyLink: 'Confidentialité',
      legalNotice:
        'VIBE protège les 15-30 ans grâce au Bouclier Mineur, à la confidentialité par défaut et à une modération active.',
      membersLabel: 'membres',
      tagSynths: 'Synthés',
      tagScreenprint: 'Sérigraphie',
      tagWebDesign: 'Web & Design',
      tagPhoto: 'Photo',
      backLabel: 'Retour',
      miniStickerSubtitle: 'Création de croquis.',
    },
    messages: {
      title: 'Messages privés',
      subtitle: 'Échanges directs protégés par le Bouclier Mineur et tes préférences de confidentialité.',
      conversationsList: 'Conversations',
      selectConversation: 'Sélectionne une conversation pour commencer à écrire.',
      backToList: 'Retour aux conversations',
      searchPlaceholder: 'Rechercher un membre...',
      emptyConversations: 'Aucun membre disponible pour cette recherche.',
      emptyThread: 'Aucun message pour l’instant. Dis bonjour pour lancer la conversation.',
      inputPlaceholder: 'Écrire un message bienveillant...',
      send: 'Envoyer',
      deleteMessage: 'Supprimer ce message',
      deletedPlaceholder: 'Message supprimé',
      unreadLabel: 'non lu',
      readLabel: 'Lu',
      sentLabel: 'Envoyé',
      canMessageLabel: 'Messagerie autorisée',
      restrictedLabel: 'Accès restreint',
      minorShieldNotice:
        'Bouclier Mineur (15-17 ans) : seuls les amis mutuels approuvés peuvent envoyer des messages privés à ce compte.',
      mutualsOnlyNotice:
        'Ce membre accepte uniquement les messages privés de ses amis mutuels ou membres autorisés.',
      blockedNotice:
        'La messagerie est désactivée car un blocage existe entre vos deux comptes.',
      suspendedNotice:
        'La messagerie est indisponible car ce compte est actuellement suspendu.',
      reportUser: 'Signaler ce profil',
      pickEmoji: 'Ajouter un emoji',
      attachMedia: 'Joindre une création',
      recordVoice: 'Joindre une note vocale',
      snippetStudio: '🎵 [Extrait synthé · 92 BPM]',
      snippetVoice: '🎙️ [Note vocale · 0:12]',
      minorShieldBadge: 'Bouclier Mineur',
      attachPhoto: 'Photo / Image',
      attachDocument: 'Document',
      removeAttachment: 'Retirer la pièce jointe',
      downloadDocument: 'Télécharger',
      openImageFullscreen: 'Afficher l’image en plein écran',
      closeLightbox: 'Fermer l’aperçu',
      recordingLabel: 'Enregistrement',
      simulatedMicBadge: 'Mode simulé',
      cancelRecording: 'Annuler l’enregistrement',
      sendVoiceNote: 'Envoyer la note vocale',
      playVoiceNote: 'Écouter la note vocale',
      pauseVoiceNote: 'Mettre en pause la note vocale',
      voiceNoteLabel: 'Note vocale',
      emojiSearchPlaceholder: 'Rechercher un émoji...',
      emojiNoResults: 'Aucun émoji trouvé.',
      reactToMessage: 'Réagir à ce message',
      moreReactions: 'Tous les émojis',
      fileTooLargeError: 'Fichier trop volumineux (max 15 Mo).',
      micBlockedBanner:
        'Micro bloqué dans l’aperçu — ouvre le site dans un nouvel onglet pour enregistrer ta voix',
      openFullscreenTab: 'Ouvrir en plein écran',
      dismissBanner: 'Fermer l’alerte micro',
      voiceCaptureError: 'Aucun son détecté. Maintiens l’enregistrement au moins 1 seconde.',
      voicePlaybackError: 'Lecture audio impossible sur cet appareil.',
      filterAll: 'Toutes',
      filterUnread: 'Non lues',
      filterOnline: 'En ligne',
      clearSearch: 'Effacer la recherche',
      pinnedSection: 'Épinglées',
      allSection: 'Discussions',
      pinConversation: 'Épingler la discussion',
      unpinConversation: 'Désépingler la discussion',
      muteConversation: 'Couper les notifications',
      unmuteConversation: 'Réactiver les notifications',
      mutedBadge: 'Silencieux',
      emptyUnreadFilter: 'Aucune conversation non lue.',
      emptyOnlineFilter: 'Aucun contact en ligne pour le moment.',
      onlineStatus: 'En ligne',
      offlineStatus: 'Hors ligne',
      typingStatus: 'En train d’écrire...',
      lastSeenPrefix: 'Vu',
      realtimeConnected: 'Temps réel actif',
      realtimeConnecting: 'Connexion...',
      realtimeReconnecting: 'Reconnexion...',
      realtimeOffline: 'Hors ligne',
      viewProfile: 'Voir le profil',
      conversationSettings: 'Paramètres et infos',
      closeDrawer: 'Fermer le panneau d’infos',
      pinnedMessagesTitle: 'Messages épinglés',
      noPinnedMessages: 'Aucun message épinglé pour le moment.',
      sharedMediaTitle: 'Médias partagés',
      noSharedMedia: 'Aucune photo, vidéo ou document partagé.',
      blockUser: 'Bloquer ce membre',
      unblockUser: 'Débloquer ce membre',
      safetyTitle: 'Sécurité & confidentialité',
      deliveredLabel: 'Distribué',
      editedTag: '(modifié)',
      replyAction: 'Répondre',
      replyingToLabel: 'Réponse à',
      cancelReply: 'Annuler la réponse',
      editAction: 'Modifier',
      editingMessageLabel: 'Modification du message',
      saveEdit: 'Enregistrer',
      cancelEdit: 'Annuler la modification',
      copyAction: 'Copier',
      copiedToast: 'Message copié.',
      forwardAction: 'Transférer',
      forwardedTag: 'Transféré de',
      forwardTitle: 'Transférer le message',
      forwardSearchPlaceholder: 'Choisir un membre autorisé...',
      forwardEmpty: 'Aucun destinataire autorisé disponible.',
      forwardedToast: 'Message transféré.',
      pinAction: 'Épingler',
      pinnedBadge: 'Épinglé',
      unpinAction: 'Désépingler',
      messageActionsMenu: 'Actions sur le message',
      attachVideo: 'Vidéo',
      attachVibePost: 'Publication VIBE',
      sharePostTitle: 'Partager une publication VIBE',
      sharePostSearch: 'Rechercher une publication...',
      sharePostEmpty: 'Aucune publication disponible.',
      unsupportedFileError: 'Format de fichier non autorisé ou invalide.',
      uploadingMedia: 'Envoi du média...',
      uploadFailedError: 'Impossible d’envoyer le média.',
      stopAndPreview: 'Terminer et réécouter',
      previewVoiceTitle: 'Aperçu de ta note vocale',
      reRecordVoice: 'Recommencer',
      playbackSpeedLabel: 'Vitesse de lecture',
      memberSince: 'Membre VIBE',
      interestsLabel: 'Centres d’intérêt',
      communitiesLabel: 'Communautés',
      profileRestrictedNotice:
        'Ce membre limite l’affichage complet de son profil selon ses préférences.',
      closeModal: 'Fermer',
    },
  },
  en: {
    common: {
      yearsOld: 'yrs',
      memberFallback: 'Member',
    },
    brand: {
      name: 'VIBE',
      slogan: 'Find your people. Create your world.',
      demoBanner: 'Demo Mode · Simulated data',
    },
    nav: {
      primaryNavLabel: 'Primary Navigation',
      mobileNavLabel: 'Mobile Bottom Navigation',
      home: 'Home',
      sidequest: 'SIDEQUEST',
      vibe: 'VIBE',
      discover: 'Discover',
      messages: 'Messages',
      unfiltered: 'UNFILTERED',
      profile: 'Profile',
      admin: 'Admin',
      create: 'Create',
      searchPlaceholder: 'Search VIBE...',
      sidebarLabel: 'Studio navigation',
      communityDockLabel: 'Quick community switcher',
    },
    controls: {
      darkMode: 'Dark mode',
      lightMode: 'Light mode',
      language: 'Language',
      demoAccount: 'Active demo profile',
      cloudAccount: 'Signed-in account',
      resetDemo: 'Reset',
      resetDemoTitle: 'Reset demo data',
      notifications: 'Notifications',
      markAllRead: 'Mark all read',
      noNotifications: 'No new notifications.',
      minorProtectedTag: 'Ages 15-17 · Minor Shield',
      adultTag: 'Ages 18-30 · Standard',
      adminTag: 'Moderation & Admin',
      activeSidequestTitle: 'ACTIVE SIDEQUEST',
      activeMembersTitle: 'Active Members',
      messageMember: 'Message',
      streakLabel: 'day streak',
      sidePanelLabel: 'Side panel · Account, Alerts & Theme',
      sidePanelOpen: 'Open',
      sidePanelClose: 'Hide',
      sidePanelShort: 'Panel',
      roles: {
        member: 'Member',
        moderator: 'Moderator',
        admin: 'Admin',
      },
    },
    sidequest: {
      title: 'SIDEQUEST',
      subtitle: 'Daily missions, collective challenges, and XP progression.',
      newQuest: 'New quest',
      scopesAriaLabel: 'Quest scopes',
      filters: {
        all: 'All',
        collective: 'Collective',
        daily: 'Daily',
        weekly: 'Weekly',
        global: 'Global',
        friend: 'Friends',
        event: 'Events',
      },
      difficulty: {
        easy: 'Easy',
        medium: 'Medium',
        hard: 'Hard',
        extreme: 'Extreme',
      },
      statuses: {
        available: 'Available',
        in_progress: 'In progress',
        completed: 'Completed',
        expired: 'Expired',
      },
      joinQuest: 'Join quest',
      advanceStep: '+1 step',
      completeQuest: 'Complete quest',
      completed: 'Completed',
      expiredAction: 'Expired',
      alreadyCompletedHint: 'Quest already completed (XP reward is granted only once).',
      expiredHint: 'This mission has expired and can no longer be validated.',
      objectiveIncompleteHint: 'Complete all objective steps before validating this quest.',
      openDetails: 'View details',
      backToQuests: 'Back to quests',
      detailsTitle: 'Mission details',
      detailedBriefLabel: 'Detailed mission brief',
      categoryLabel: 'Category',
      difficultyLabel: 'Difficulty',
      durationLabel: 'Duration',
      rewardLabel: 'XP Reward',
      objectiveLabel: 'Measurable objective',
      progressLabel: 'Progress',
      statusLabel: 'Status',
      conditionsTitle: 'Conditions required to succeed',
      conditionsSubtitle: 'Satisfy every requirement below to unlock your XP reward.',
      stepsUnit: 'steps',
      participants: 'participants',
      xpProgress: 'XP Progression',
      level: 'Level',
      nextLevelIn: 'Next level in',
      streak: 'Streak',
      days: 'days',
      badgesTitle: 'Badges & Distinctions',
      unlocked: 'Unlocked',
      locked: 'Locked',
      emptyTitle: 'No quests in this category',
      emptyDesc: 'Create the first mission to rally the community.',
      activeQuestHeader: 'SIDEQUEST ACTIVE',
      liveTimer: 'Live quest timer',
      claim: 'CLAIM',
      vibePointsLabel: 'VIBE Points',
      badgesSubtitle: 'Synchronized with your profile and verified actions.',
      xpVsVibeHint: 'Ranks & leaderboards use XP only. VIBE Points measure community engagement.',
      xpRankRuleTag: 'Rank & leaderboard score',
      vibeEngagementTag: 'Community engagement',
      allQuestsDoneTitle: 'All current quests completed!',
      allQuestsDoneCta: 'New quest',
      dismissActiveQuest: 'Switch active quest',
      showActiveQuest: 'Show active quest',
      rankTierGold: 'GOLD III',
      rankTitleLabel: 'SYNTH CREATOR',
      smallChallengeLabel: 'Quick challenge',
      grandChallengeLabel: 'Grand challenge',
      extremeChallengeLabel: 'Extreme challenge',
      nextRankLabel: 'Next rank:',
      xpMissingSuffix: 'XP left',
      maxRankLabel: 'Maximum rank reached · Certified status active',
      vibeurGoalLabel: 'VIBEUR Certification',
      vibeurCertifiedBadge: 'VIBEUR CERTIFIED',
      vibeurBadgeAria: 'VIBEUR Certified',
      viewAllRanks: 'View all ranks (Bronze → VIBEUR)',
      openRanksPage: 'Ranks page',
      ranksDrawerTitle: 'Official 7-Rank Ladder',
      ranksDrawerSubtitle: 'Complete Easy (+5 XP), Medium/Hard (+25 XP), and Extreme (+50 XP) quests to climb all 7 ranks up to VIBEUR.',
      currentRankTag: 'Current rank',
      reachedRankTag: 'Reached',
      xpThresholdPlus: '+',
      celebrationTitle: 'Congratulations! You are VIBEUR Certified',
      celebrationSubtitle: 'You crossed the ultimate SIDEQUEST milestone and unlocked the highest community rank.',
      celebrationBadgeNotice: 'Your glowing VIBEUR Certified checkmark now shines next to your name across VIBE.',
      celebrationCta: 'Keep creating',
      ranksPage: {
        title: 'SIDEQUEST Ranks & Progression',
        subtitle: 'Explore all 7 official ranks, your current tier, progression rewards, and exact conditions to reach the next rank.',
        backToQuests: 'Back to SIDEQUEST',
        currentRankCardTitle: 'Your current rank',
        nextRankCardTitle: 'Next rank target',
        conditionsHeading: 'Conditions to reach the next rank',
        rewardsHeading: 'Progression rewards',
        allRanksTitle: 'All 7 official SIDEQUEST ranks',
        allRanksSubtitle: 'Thresholds stay synced live across your profile, leaderboards, and the Admin console.',
        thresholdLabel: 'XP threshold',
        rangeLabel: 'Range',
        xpToReachPrefix: 'Need',
        unlockedStatus: 'Unlocked',
        currentStatus: 'Current rank',
        lockedStatus: 'Locked',
        maxRankReachedTitle: 'Supreme VIBEUR rank unlocked!',
        maxRankReachedDesc: 'You unlocked every SIDEQUEST tier and all associated progression rewards.',
        easyQuestsEquivalent: 'Easy quests (+5 XP)',
        grandQuestsEquivalent: 'Grand challenges (+25 XP)',
        extremeQuestsEquivalent: 'Extreme challenges (+50 XP)',
        orPostsEquivalent: 'or VIBE posts (+25 XP, max 100 XP/day)',
        totalXpLabel: 'Total XP',
        progressToNextLabel: 'Tier progress',
        xpOnlyNotice: 'Ranks and VIBEUR certification depend strictly on real XP (separate from VIBE Points).',
      },
      collective: {
        badge: 'Collective quest',
        cadences: {
          daily: 'Collective · Daily',
          weekly: 'Collective · Weekly',
          event: 'Collective · Event',
        },
        invitesBannerTitle: 'Pending team invitations',
        invitesBannerSubtitle: 'Members from your communities invited you to join a collective mission.',
        invitedByLabel: 'Invited by',
        acceptInvite: 'Join team',
        declineInvite: 'Decline',
        inviteAcceptedToast: 'You joined the collective team!',
        inviteDeclinedToast: 'Invitation declined.',
        joinTeam: 'Join team',
        teamJoinedToast: 'Welcome to the team! You can now log contributions.',
        teamFullError: 'This team has reached its member limit.',
        collectiveProgressLabel: 'Collective progress',
        teamNameLabel: 'Team',
        participantsTitle: 'Team participants',
        captainRole: 'Captain',
        memberRole: 'Member',
        eligibleBadge: 'XP Eligible',
        needsContributionBadge: '1+ contribution needed',
        rewardedBadge: 'XP Distributed',
        contributionsCountSuffix: 'contrib.',
        inviteSectionTitle: 'Invite members from your communities',
        inviteSelectPlaceholder: 'Pick a member to invite…',
        inviteButton: 'Send invite',
        inviteSentToast: 'Invitation sent to the selected member!',
        pendingInviteTag: 'Pending invite',
        noEligibleCandidates: 'Every available member from this community is already invited or on the team.',
        contributeTitle: 'Contribute to the collective objective',
        contributeSubtitle: 'Each contribution logs a timestamped proof and a unique verification tag.',
        proofTypeLabel: 'Verifiable contribution type',
        proofTypes: {
          milestone_log: 'Milestone logged',
          creative_note: 'Creative note / draft',
          community_post: 'Community deliverable',
        },
        proofSummaryLabel: 'Verifiable description of your contribution',
        proofSummaryPlaceholder: 'e.g. Recorded bass loop at 92 BPM and synced export with the squad…',
        stepsDeltaLabel: 'Steps contributed',
        submitContribution: 'Submit verified contribution',
        contributionAddedToast: 'Verified contribution added to the collective goal!',
        verifiedLogTitle: 'Verified contributions ledger',
        verifiedLogEmpty: 'No verified contributions yet — be the first teammate to kick off the mission.',
        verificationCodePrefix: 'Verify tag',
        validateTeamBtn: 'Validate mission & distribute XP',
        rewardsDistributedToast: 'Collective mission validated! XP rewards distributed once to verified contributors.',
        rewardsAlreadyLocked: 'Rewards already distributed once to all verified contributors.',
        objectiveIncompleteLock: 'Reach 100% of the collective goal before validating.',
        noVerifiedContributorsLock: 'At least one teammate must submit a verified contribution.',
        discussionTitle: 'Mission discussion space',
        discussionSubtitle: 'Coordinate milestones and share live feedback with your team.',
        discussionEmpty: 'No team messages yet. Start coordinating below!',
        discussionPlaceholder: 'Write a message to your team…',
        sendMessageBtn: 'Send',
        joinToParticipateHint: 'Join this collective team to contribute, invite members, and chat.',
      },
      leaderboard: {
        title: 'SIDEQUEST Leaderboard',
        subtitle: 'Compare your XP earned in the selected window with friends, your community, and all of VIBE.',
        scopesAriaLabel: 'SIDEQUEST leaderboard scope',
        periodsAriaLabel: 'Leaderboard time period',
        communityFilterAriaLabel: 'Filter by community',
        scopes: {
          friends: 'Friends',
          community: 'My community',
          global: 'VIBE Global',
        },
        periods: {
          today: 'Today',
          week: 'This week',
          month: 'This month',
          all: 'All time',
        },
        periodRuleHint: 'Ranked strictly by XP earned within the selected period.',
        allTimeRuleHint: 'Ranked by cumulative lifetime XP.',
        allMyCommunities: 'All my communities',
        participantsSuffix: 'ranked',
        yourPositionTitle: 'Your current position',
        yourPositionNotRanked: 'You are not in this leaderboard yet.',
        podiumFirst: '1st',
        podiumSecond: '2nd',
        podiumThird: '3rd',
        colPosition: 'Position',
        colMember: 'Member',
        colRank: 'Rank',
        colPeriodXp: 'Period XP',
        colAllTimeXp: 'Total XP',
        totalXpPrefix: 'Total:',
        youBadge: 'You',
        friendBadge: 'Friend',
        loadingLabel: 'Computing live rankings…',
        emptyFriendsTitle: 'No ranked friends yet',
        emptyFriendsDesc: 'Connect with friends or complete quests to start competing together.',
        emptyCommunityTitle: 'No active community joined',
        emptyCommunityDesc: 'Join a community in VIBE to compare your progress with fellow members.',
        emptyGlobalTitle: 'No ranked members yet',
        emptyGlobalDesc: 'Complete a SIDEQUEST mission to kick off the rankings.',
        guestPrivateTitle: 'Sign in for personal leaderboards',
        guestPrivateDesc: 'Sign in or select a profile to view friends and community leaderboards.',
        errorLoad: 'Unable to load the SIDEQUEST leaderboard right now.',
        retryBtn: 'Retry',
      },
    },
    vibe: {
      title: 'VIBE',
      subtitle: 'Discover your communities and share creative moments.',
      newPost: 'Publish',
      allCommunities: 'All communities',
      yourInterests: 'My interests',
      communitiesTitle: 'Communities to explore',
      join: 'Join',
      joined: 'Joined',
      members: 'members',
      commentSingular: 'Comment',
      comments: 'Comments',
      addComment: 'Comment',
      postComment: 'Send',
      commentPlaceholder: 'Add a thoughtful comment...',
      report: 'Report',
      blockUser: 'Block',
      blockedBanner: 'You blocked this user.',
      unblock: 'Unblock',
      emptyFeedTitle: 'No posts match your view',
      emptyFeedDesc: 'Reset filters or share the first post in this community.',
      resetFilters: 'Reset filters',
      composerPlaceholder: 'Share an idea, project, or moment with your community...',
      selectCommunity: 'Choose a community',
      publish: 'Publish now',
      trendingCommunities: 'Trending Communities',
      featuredSessionLabel: 'Featured Studio Session',
      liveChatTitle: 'LIVE CHAT',
      chatPlaceholder: 'Send a message...',
      chatEmpty: 'Be the first to drop a note on this session.',
      playPreview: 'Play audio preview',
      pausePreview: 'Pause audio preview',
      muteAudio: 'Mute audio',
      unmuteAudio: 'Unmute audio',
      feedSectionTitle: 'Community Feed',
      filterForYou: 'For You',
      filterMyCommunities: 'My Communities',
      filterTrending: 'Trending',
      attachPhoto: 'Photo',
      attachAudio: 'Audio',
      attachPoll: 'Poll',
      attachQuest: 'Link Sidequest',
      photoChoiceLabel: 'Choose a studio visual',
      photoPresetSynth: 'Synth Session',
      photoPresetArt: 'Visual Lab',
      photoPresetBuilders: 'Open Builders',
      audioTitlePlaceholder: 'Track loop title (e.g. Midnight Tape)',
      audioBpmLabel: 'BPM',
      pollOptionAPlaceholder: 'Option A (e.g. Acoustic cut)',
      pollOptionBPlaceholder: 'Option B (e.g. Synth remix)',
      selectQuestLabel: 'Linked Sidequest',
      noQuestOption: 'No linked quest',
      xpRewardBadge: 'XP',
      votesLabel: 'votes',
      pollVotedLabel: 'Vote recorded',
      hideComments: 'Hide comments',
      showComments: 'Show comments',
      reactions: {
        spark: 'Heart',
        clap: 'Clap',
        fire: 'Fire',
      },
    },
    unfiltered: {
      title: 'UNFILTERED',
      subtitle: 'Questions of the day, live polls, and moderated discussions.',
      qotdLabel: 'Question of the Day',
      pollsTitle: 'Active Polls',
      pollsSectionHeading: 'Polls & Question of the Day',
      pollsFilterAriaLabel: 'Filter polls',
      filterAll: 'All',
      filterActive: 'Active',
      filterClosed: 'Ended',
      activePollTag: 'Active Poll',
      closedBadge: 'Poll Ended',
      closedNotice: 'Poll closed — voting has ended, final results shown.',
      hiddenResultsNotice: 'Results stay hidden until you vote to prevent bias.',
      openResultsNotice: 'Live results · Click an option to cast your single vote.',
      yourVoteTag: 'Your vote',
      leadingOptionTag: 'Leading',
      signInToVote: 'Sign in or pick a profile to vote on this poll.',
      alreadyVotedError: 'You have already voted on this poll (one vote per member).',
      voteError: 'Unable to record your vote right now.',
      submittingVote: 'Saving vote…',
      emptyPolls: 'No polls in this category.',
      byCreator: 'By',
      allCategories: 'All categories',
      categoryFilterAriaLabel: 'Filter by category',
      discussionsTitle: 'Open Discussions',
      totalVotes: 'votes',
      voted: 'Vote recorded — one vote per member',
      votePrompt: 'Select an option to vote',
      moderatedLabel: 'Moderated space',
      matureBadge: '18-30',
      minorGatedTitle: '18-30 Audience Only',
      minorGatedDesc: 'Under 15-17 minor protection rules, this mature discussion is hidden for your account.',
      shareOpinion: 'Share your take',
      opinionPlaceholder: 'Share a constructive perspective...',
      newDiscussion: 'Start discussion',
      newOpenDiscussion: 'New discussion',
      report: 'Report',
      emptyDiscussions: 'No active discussions available for your profile.',
      sortAriaLabel: 'Sort discussions',
      sortRecent: 'Most recent',
      sortPopular: 'Most popular',
      sortActive: 'Most active',
      followDiscussion: 'Follow',
      followingDiscussion: 'Following',
      followToastOn: 'Following discussion — you will be notified when someone replies.',
      followToastOff: 'Unfollowed discussion.',
      replyAction: 'Reply',
      replyPlaceholder: 'Write a constructive reply...',
      sendReply: 'Reply',
      editComment: 'Edit',
      saveComment: 'Save',
      deleteComment: 'Delete',
      editedTag: 'edited',
      hideContent: 'Hide',
      blockAuthor: 'Block',
      hiddenToast: 'Content hidden from your UNFILTERED feed.',
      blockedToast: 'Member blocked — their messages are now hidden.',
      commentDeletedToast: 'Comment deleted.',
      commentUpdatedToast: 'Comment updated.',
      loadMoreDiscussions: 'Load more discussions',
      loadingDiscussions: 'Loading discussions…',
      remainingLabel: 'remaining',
      signInToInteract: 'Sign in or select a profile to participate in discussions.',
      noCommentsYet: 'No replies yet — start the conversation!',
      showThreadReplies: 'Show replies',
      hideThreadReplies: 'Hide replies',
      moderationMenuAria: 'Moderation controls',
      discussionCategoriesLabel: 'Categories',
      allDiscussionCategories: 'All',
      debateFilterAll: 'All debates',
      debateFilterTrending: 'Trending',
      debateFilterRecent: 'Recent',
      debateFilterMostCommented: 'Most commented',
      debateFilterDailyQuestion: 'Questions of the day',
      dailyQuestionBadge: 'Question of the day',
      emptyFilteredDiscussions: 'No debates match this category or filter yet.',
      resetDiscussionFilters: 'Reset filters',
    },
    discover: {
      title: 'Discover',
      subtitle: 'Find creative communities, events, members, and quests tailored to your world.',
      searchPlaceholder: 'Search a community, user, topic, quest, or event...',
      searchLabel: 'Dynamic search in Discover',
      clearSearch: 'Clear search',
      allCategories: 'All topics',
      categories: {
        creative: 'Creative',
        music: 'Music',
        tech: 'Tech',
        sport: 'Sport',
        culture: 'Culture',
      },
      featuredQuestsTitle: 'Featured Challenges',
      creatorsTitle: 'Active Creators',
      openFeed: 'Open feed',
      openQuests: 'Browse quests',
      noResults: 'No matching communities or topics found.',
      searchEmptyTitle: 'No results found',
      searchEmptyDesc: 'Try another keyword, check your spelling, or reset the search.',
      resetSearchBtn: 'Reset search',
      searchingLabel: 'Searching…',
      suggestionsTitle: 'Top suggestions',
      recentSearchesTitle: 'Recent searches',
      clearHistoryBtn: 'Clear all',
      removeHistoryAria: 'Remove recent search',
      searchResultsTitle: 'Results ranked by relevance',
      resultsGroups: {
        communities: 'Communities',
        users: 'Users',
        themes: 'Topics',
        quests: 'Quests',
        events: 'Events',
      },
      entityBadges: {
        community: 'Community',
        user: 'Member',
        theme: 'Topic',
        quest: 'Quest',
        event: 'Event',
      },
      activeRecentSuffix: 'active recently',
      privacy: {
        public: 'Public',
        request_to_join: 'Request to join',
        private: 'Private',
      },
      viewCommunity: 'View community',
      backToDiscover: 'Back to Discover',
      joinBlockedGuest: 'Sign in or select a profile to join a community.',
      sections: {
        recommendedTitle: 'Recommended for you',
        recommendedSubtitle: 'Curated from your profile interests, recent activity, and circle — excluding joined spaces.',
        popularTitle: 'Popular communities',
        popularSubtitle: 'Most followed creative spaces across VIBE.',
        newTitle: 'New communities',
        newSubtitle: 'Freshly launched communities ready to explore.',
        activeTitle: 'Active communities',
        activeSubtitle: 'Spaces bustling with recent posts and upcoming meetups.',
        friendsTitle: 'Friends’ communities',
        friendsSubtitle: 'Communities your friends are part of.',
      },
      reasons: {
        interest_match: 'Matches your interests',
        activity_affinity: 'Based on your recent activity',
        friend_circle: 'Joined by your friends',
        fresh_pick: 'Fresh pick for you',
      },
      friendsJoinedPrefix: 'Friends here:',
      refreshRecommendations: 'Rotate suggestions',
      loadMoreCommunities: 'Load more',
      loadingMore: 'Loading…',
      emptyRecommended: 'You have already joined every matching community in this category!',
      emptyFriendsSection: 'Connect with friends or switch category to see their communities.',
      emptyCategorySection: 'No communities available in this category right now.',
      minorSafeFilterNotice: '15-17 Minor Shield active: 18+ communities and events are automatically filtered out.',
      detail: {
        membersStat: 'Members',
        activeRecentStat: 'Active recently',
        postsStat: 'Recent posts',
        eventsStat: 'Upcoming events',
        recentPostsTitle: 'Recent posts',
        recentPostsEmpty: 'No recent posts in this community yet.',
        upcomingEventsTitle: 'Upcoming events',
        upcomingEventsEmpty: 'No upcoming events scheduled yet.',
        activeQuestsTitle: 'Related quests',
        activeQuestsEmpty: 'No active quests linked to this community yet.',
        rsvpJoin: 'RSVP Going',
        rsvpGoing: 'Going',
        rsvpSignInHint: 'Sign in to RSVP for this event.',
        attendeesSuffix: 'attending',
        openQuestInSidequest: 'Open in SIDEQUEST',
        forbiddenMinorTitle: '18-30 Audience Only',
        forbiddenMinorDesc: 'This community is restricted under 15-17 minor protection rules.',
        notFoundTitle: 'Community not found',
        loadingDetail: 'Loading community…',
      },
      events: {
        sectionTitle: 'Community Events',
        sectionSubtitle:
          'Online events, creative contests, collective challenges, workshops, and supervised meetups.',
        publishBtn: 'Publish event',
        publishCommunityHint: 'Join a community first to publish an event.',
        allTypes: 'All events',
        types: {
          online_event: 'Online event',
          creative_contest: 'Creative contest',
          collective_challenge: 'Collective challenge',
          workshop: 'Workshop',
          supervised_meetup: 'Supervised meetup',
        },
        participateBtn: 'Participate',
        participatingBtn: 'Participating',
        viewDetailsBtn: 'Details',
        organizedByPrefix: 'Hosted by',
        participantsSuffix: 'participants',
        timezoneLabel: 'Timezone',
        locationLabel: 'Public venue or online space',
        privacyNoticeShort: 'Public venue or online studio only — no private addresses exposed.',
        emptyFiltered: 'No events match this filter yet.',
        loadMoreEvents: 'Load more events',
        loadingEvents: 'Loading events…',
        remindersBarTitle: 'Event Reminders & Notifications',
        remindersEmpty: 'Participate in an event to activate automatic reminders.',
        reminderActiveBadge: 'Reminder on',
        reminderLeadOptions: {
          m15: '15 min before',
          h1: '1 hr before',
          h24: '24 hrs before',
        },
        markAllEventsRead: 'Mark all read',
        detail: {
          backToDiscover: 'Back to Discover',
          backToCommunity: 'Back to community',
          loading: 'Loading event…',
          notFoundTitle: 'Event not found',
          forbiddenMinorTitle: '18-30 Audience Only',
          forbiddenMinorDesc:
            'This event is restricted under 15-17 minor protection rules.',
          dateAndTimeTitle: 'Date, time & timezone',
          timezoneExplicitLabel: 'Official timezone',
          safeLocationTitle: 'Supervised venue / online space',
          supervisionTitle: 'Safety & supervision',
          privacyGuardNotice:
            'Privacy shield active: no home addresses, access codes, or private GPS coordinates are published.',
          organizerTitle: 'Hosting community',
          openCommunityBtn: 'Open community',
          joinCommunityNotice: 'Join this community to publish or keep up with its upcoming events.',
          attendeesTitle: 'Registered participants',
          noAttendeesYet: 'Be the first member to confirm your participation!',
          remindersTitle: 'Reminders & notifications',
          remindersDesc:
            'Receive an alert in your VIBE notifications before this event begins.',
          reminderToggleLabel: 'Enable automatic reminder',
          reminderLeadLabel: 'Reminder timing',
          reminderScheduledPrefix: 'Scheduled reminder:',
          reminderSendTestBtn: 'Send reminder now',
          reminderSentToast: 'Reminder sent to your VIBE notifications!',
          reminderSavedToast: 'Reminder preferences saved.',
          notificationsTitle: 'Event notification feed',
          notificationsEmpty: 'No notifications recorded for this event yet.',
          signInReminderHint: 'Sign in or select a profile to manage reminders.',
        },
        publishModal: {
          title: 'Publish a community event',
          subtitle:
            'Share a safe workshop, contest, challenge, or supervised meetup with your community.',
          closeAria: 'Close publish event dialog',
          noCommunityJoinedTitle: 'No joined community yet',
          noCommunityJoinedDesc:
            'Join a community in Discover first before publishing a new event.',
          communityLabel: 'Hosting community',
          eventTypeLabel: 'Event format',
          titleLabel: 'Event title',
          titlePlaceholder: 'e.g. Printmaking & collective zine workshop',
          descriptionLabel: 'Detailed description',
          descriptionPlaceholder:
            'Explain the schedule, what members should prepare, and how to join safely...',
          dateLabel: 'Date',
          timeLabel: 'Start time',
          timezoneLabel: 'Timezone',
          durationLabel: 'Duration (hours)',
          durationHoursSuffix: 'h',
          locationLabel: 'Safe public venue or online space',
          locationPlaceholder: 'e.g. Online · VIBE Studio or Public Library Hall (supervised)',
          locationPrivacyHint:
            'Enter only an online space or public cultural venue. Street addresses, apartments, access codes, postal codes, and GPS coordinates are blocked.',
          coverLabel: 'Cover artwork',
          adultOnlyLabel: '18-30 audience only',
          adultOnlyHint: 'Automatically hidden from 15-17 minor accounts.',
          cancelBtn: 'Cancel',
          submitBtn: 'Publish event',
          submittingBtn: 'Publishing…',
          publishedToast: 'Event published and community members notified!',
          errors: {
            communityRequired: 'Please select a hosting community.',
            titleRequired: 'Please enter an event title.',
            titleTooShort: 'Title must be between 5 and 110 characters.',
            descriptionRequired: 'Please enter a description.',
            descriptionTooShort: 'Description must be between 15 and 600 characters.',
            unsafeContactInfo: 'Do not include email addresses, phone numbers, or private links.',
            invalidDateTime: 'Please provide a valid date and time.',
            eventInPast: 'Event start time must be in the future.',
            invalidTimezone: 'Please pick a valid IANA timezone.',
            locationRequired: 'Please specify a public venue or online space.',
            unsafePrivateLocation:
              'Location rejected for privacy protection: street addresses, apartment numbers, access codes, postal codes, GPS coordinates, and private links are not allowed.',
            invalidImage: 'Please choose a valid cover image.',
            minorCannotPublish18Plus: '15-17 accounts cannot publish 18+ events.',
            notCommunityMember: 'You must be a member of this community to publish an event.',
            forbiddenMinor: 'Action blocked under 15-17 minor protection rules.',
            notFound: 'Community not found.',
            generic: 'Unable to publish this event right now.',
          },
        },
      },
    },
    profile: {
      title: 'My Profile',
      subtitle: 'Identity, interests, and age-based safety protections.',
      ageSafetyTitle: 'Safety & Age Protection',
      minorSafetyActive: 'Minor Shield (15-17) active',
      minorSafetyDesc: 'Open direct messaging from strangers is disabled. 18+ sensitive threads are filtered automatically. Profile visibility is restricted to joined communities.',
      standardSafetyDesc: 'Standard 18-30 account. Direct messaging stays scoped to mutuals or shared communities.',
      dmPolicyLabel: 'Direct Message Policy',
      dmRestricted: 'Blocked from strangers (15-17 Protection)',
      dmMutuals: 'Mutual friends only',
      dmCommunity: 'Shared community members',
      interestsTitle: 'Interests',
      interestsHint: 'Pick at least 2 interests to tailor your VIBE feed.',
      achievementsTitle: 'Achievements & Progress',
      blockedUsersTitle: 'Blocked Users',
      noBlockedUsers: 'No blocked accounts right now.',
      unblockUser: 'Unblock',
      statsXp: 'Total XP',
      statsVibePoints: 'VIBE Points',
      statsQuests: 'Quests done',
      statsCommunities: 'Communities',
      openAdminPanel: 'Open Admin Console',
      editProfileBtn: 'Edit my profile',
      customizeTitle: 'Customize my profile',
      customizeSubtitle:
        'Update your banner, identity, and interest tags, then preview before saving.',
      tabEdit: 'Edit',
      tabPreview: 'Preview',
      livePreviewTitle: 'Live preview',
      previewHint: 'This is exactly how your profile will look once saved.',
      bannerSectionLabel: 'Profile banner',
      uploadBannerBtn: 'Upload image',
      resetBannerBtn: 'Use pastel theme',
      avatarSectionLabel: 'Profile photo',
      uploadAvatarBtn: 'Upload photo',
      studioAvatarsLabel: 'Or pick a VIBE avatar',
      displayNameLabel: 'Display name',
      usernameLabel: 'Username',
      bioLabel: 'Bio',
      bioPlaceholder:
        'Share your creative vibe, current projects, or what you are exploring...',
      locationLabel: 'Location (optional)',
      locationPlaceholder: 'e.g. Lyon, France or Quebec',
      locationPrivacyHint:
        'City, region, or country only — never enter a street address or postal code.',
      clearLocationAria: 'Clear location',
      tagsSectionLabel: 'Interest tags',
      tagsPlaceholder: 'Add an interest (e.g. Vinyl)...',
      addTagBtn: 'Add',
      tagsSuggestionsLabel: 'Quick suggestions',
      tagsLimitHint: 'Up to 10 colorful tags',
      removeTagAria: 'Remove',
      saveProfileBtn: 'Save changes',
      savingProfileBtn: 'Saving...',
      savedProfileToast: 'Profile updated and saved!',
      backToEditBtn: 'Back to edit',
      unsavedChangesBadge: 'Preview before saving',
      errUsernameInvalid:
        'Username must be 3 to 32 characters (letters, numbers, . _ -).',
      errDisplayNameShort: 'Display name must be at least 2 characters.',
      errBioUnsafe:
        'To protect the community, avoid emails, phone numbers, or links in your bio.',
      errPreciseAddress:
        'Please enter a city, region, or country only (no street address or postal code).',
      errInvalidImage: 'Invalid image format or file too large.',
      errSaveFailed: 'Unable to save your profile right now. Please try again.',
      progressionTitle: 'Progression & Levels',
      progressionSubtitle: 'Every XP point comes strictly from real actions completed on SIDEQUEST and VIBE.',
      levelLabel: 'Level',
      nextLevelLabel: 'Next level',
      xpNeededExact: 'XP needed to reach level',
      rankTierPrefix: 'Current rank',
      nextRankInPrefix: 'Next rank in',
      xpVsVibeTitle: 'XP vs VIBE Points',
      xpRuleHeading: 'XP — Level, Ranks & Leaderboards',
      vibePointsRuleHeading: 'VIBE Points — Community Engagement',
      badgesEarnedTitle: 'Earned Badges',
      badgesToUnlockTitle: 'Badges to Unlock',
      rarityFilterLabel: 'Filter by rarity',
      rarityAll: 'All',
      rarityRare: 'Rare',
      rarityEpic: 'Epic',
      rarityLegendary: 'Legendary',
      conditionLabel: 'Condition',
      unlockedLabel: 'Unlocked',
      noBadgesEarned: 'No badges earned in this category yet.',
      allBadgesUnlocked: 'Amazing! You unlocked every badge in this category.',
      historySectionTitle: 'Progression History',
      xpHistoryTab: 'XP History',
      vibePointsHistoryTab: 'VIBE Points',
      questsHistoryTab: 'Completed Quests',
      noXpHistoryTitle: 'No XP gains recorded yet',
      noXpHistoryDesc: 'Complete a SIDEQUEST or publish a post on VIBE to record your first real XP.',
      noVibePointsHistoryTitle: 'No VIBE Points recorded yet',
      noVibePointsHistoryDesc: 'Vote on UNFILTERED polls, join debates, RSVP to events, or finish quests to earn VIBE Points.',
      noQuestsHistoryTitle: 'No completed quests recorded yet',
      noQuestsHistoryDesc: 'Complete a mission in SIDEQUEST to see it logged here.',
      actionQuestCompleted: 'SIDEQUEST Mission',
      actionCollectiveQuest: 'Collective Quest',
      actionPostPublished: 'VIBE Post',
      actionStarterBonus: 'Starter Bonus',
      actionPollVoted: 'UNFILTERED Poll',
      actionDiscussionCreated: 'Debate Started',
      actionDiscussionCommented: 'Debate Reply',
      actionEventRsvp: 'Event RSVP',
      goToSidequestCta: 'Explore SIDEQUEST',
      goToVibeCta: 'Post on VIBE',
      navAriaLabel: 'Profile sections',
      navTabs: {
        publications: 'Publications',
        activities: 'Activities',
        badges: 'Badges',
        communities: 'Communities',
      },
      publicationsTitle: 'My publications',
      publicationsSubtitle: 'All creations and ideas you have shared across your VIBE circles.',
      newPublicationBtn: 'New post',
      emptyPublicationsTitle: 'No publications yet',
      emptyPublicationsDesc:
        'Share a project, track, or idea in a community to see your posts appear here.',
      emptyPublicationsCta: 'Create my first post',
      openCommunityFeedBtn: 'Open feed',
      activitiesTitle: 'Recent activity on VIBE',
      activitiesSubtitle:
        'Your real posts, SIDEQUEST missions, comments, and discussions in chronological order.',
      activityFilters: {
        all: 'All',
        post: 'Posts',
        quest: 'Quests',
        comment: 'Comments',
        discussion: 'Discussions',
      },
      activityBadges: {
        post: 'Post',
        quest: 'Quest',
        comment: 'Comment',
        discussion: 'Discussion',
      },
      emptyActivitiesTitle: 'No activity recorded yet',
      emptyActivitiesDesc:
        'Start by posting on VIBE, commenting on a post, or completing a SIDEQUEST to track your journey here.',
      emptyFilteredActivities: 'No activity in this category yet.',
      viewInAppBtn: 'View',
      communitiesTitle: 'Joined communities',
      communitiesSubtitle: 'The creative circles you are currently part of on VIBE.',
      discoverCommunitiesCta: 'Discover communities',
      leaveCommunityBtn: 'Leave',
      emptyCommunitiesTitle: 'No communities joined yet',
      emptyCommunitiesDesc:
        'Explore VIBE creative circles to join communities that match your interests.',
      membersCountLabel: 'members',
      minorSafeTag: '15-30 Safe',
      safety: {
        sectionTitle: 'Safety & Protection',
        sectionSubtitle:
          'Control your privacy, interactions, and alerts. Every setting is verified and enforced server-side.',
        minorProtectionBadge: '15–17 Protection Active',
        adultProtectionBadge: '18–30 Space',
        minorBannerTitle: 'Enhanced Minor Protection (Ages 15–17)',
        minorBannerDesc:
          'Public visibility and private messages with adults (18–30) are locked server-side and cannot be bypassed.',
        crossAgeRuleNote:
          'Strict VIBE safeguard: direct messages between minor accounts (15–17) and adult accounts (18–30) are always blocked.',
        lockedForMinors: 'Locked 15–17',
        savingLabel: 'Saving…',
        savedToast: 'Safety settings saved.',
        minorBlockedToast:
          'Blocked: this option conflicts with minor protection rules (ages 15–17).',
        errorToast: 'Could not save this safety setting right now.',
        privacyGroupTitle: 'Privacy & Interactions',
        profileVisibilityLabel: 'Who can view your profile',
        profileVisibilityHint: 'Controls who can see your bio, stats, and banner.',
        dmPolicyLabel: 'Who can send you direct messages',
        dmPolicyHint: 'Always filtered by strict 15–17 vs. 18–30 age boundaries.',
        commentPolicyLabel: 'Who can comment on your posts',
        commentPolicyHint: 'Enforced on every incoming comment attempt.',
        communitiesVisibilityLabel: 'Joined communities visibility',
        communitiesVisibilityHint: 'Choose who can view your list of creative circles.',
        options: {
          public: 'Public',
          everyone: 'Everyone',
          community_members: 'Shared communities',
          mutuals_only: 'Friends only',
          restricted_minor: '15–17 friends only',
          private: 'Private (only me)',
          nobody: 'Nobody',
        },
        notificationsTitle: 'Notification Controls',
        notificationsSubtitle: 'Keep only the alerts that matter to your VIBE rhythm.',
        notifMessagesLabel: 'Direct messages',
        notifMessagesDesc: 'Alert when an authorized direct message arrives.',
        notifCommentsLabel: 'Comments',
        notifCommentsDesc: 'Alert when someone replies to your posts.',
        notifQuestsLabel: 'SIDEQUEST missions',
        notifQuestsDesc: 'Progress reminders and completed quest alerts.',
        notifCommunityLabel: 'Community activity',
        notifCommunityDesc: 'Updates and discussions in your joined circles.',
        blockedSectionTitle: 'Blocked Users',
        blockedSectionSubtitle:
          'Blocked accounts cannot message you, comment on your posts, or view your profile.',
        blockPickerLabel: 'Block a member',
        blockPickerPlaceholder: 'Select a member…',
        blockUserBtn: 'Block',
        blockedToast: 'User blocked and synced.',
        unblockedToast: 'User unblocked.',
        noMoreMembersToBlock: 'No other members available to block.',
        reportSectionTitle: 'Report a User or Behavior',
        reportSectionSubtitle:
          'Facing an issue or unsafe behavior? Send a protected report directly to moderation.',
        reportTargetLabel: 'Member or issue to report',
        reportGeneralOption: 'Other behavior or general safety concern',
        reportActionBtn: 'Report',
        reportsSubmittedLabel: 'reports submitted',
      },
    },
    admin: {
      title: 'Admin & Moderation Console',
      subtitle: 'Community governance, report triage, and safety audit trail.',
      demoWarning: 'Local simulation: in production, access is verified server-side.',
      accessDeniedTitle: 'Restricted to Moderators and Admins',
      accessDeniedDesc: 'Your current demo profile is a standard member. Switch to the Admin demo profile to inspect this console.',
      switchToAdmin: 'Switch to Admin (Sora)',
      sectionsAriaLabel: 'Admin sections',
      tabs: {
        overview: 'Overview',
        reports: 'Reports',
        users: 'Users',
        content: 'Content & Quests',
        ranks: 'SIDEQUEST Ranks',
        logs: 'Audit Log',
      },
      ranksConfig: {
        title: 'SIDEQUEST Rank Thresholds Configuration',
        subtitle: 'Customize XP thresholds for each tier. Updates immediately recalculate ranks across profiles, SIDEQUEST, and leaderboards.',
        bronzeLockedHint: 'Fixed starting tier (0 XP)',
        minXpLabel: 'Minimum threshold (XP)',
        rangePreviewLabel: 'Active range',
        saveBtn: 'Save thresholds',
        savingBtn: 'Saving…',
        resetBtn: 'Reset to defaults',
        savedToast: 'Rank thresholds saved and synced!',
        resetToast: 'Default thresholds restored.',
        forbiddenError: 'Admin authorization required.',
        saveError: 'Unable to save rank thresholds.',
        errInvalidNumber: 'Each threshold must be a non-negative whole integer.',
        errBronzeZero: 'Bronze threshold must stay at 0 XP.',
        errMustAscend: 'Each tier threshold must be strictly greater than the previous tier.',
        errTooHigh: 'Maximum allowed threshold is 1,000,000 XP.',
      },
      kpiUsers: 'Active accounts',
      kpiPendingReports: 'Pending reports',
      kpiQuestsActive: 'Active quests',
      kpiPollsVotes: 'Recorded votes',
      pendingReportsTitle: 'Moderation Queue',
      noPendingReports: 'No pending reports in the queue.',
      hideContent: 'Hide content',
      dismissReport: 'Dismiss',
      suspendUser: 'Suspend',
      unsuspendUser: 'Restore access',
      suspendedBadge: 'Suspended',
      restoreContent: 'Restore',
      archiveQuest: 'Archive',
      statusArchived: 'Archived',
      statusActive: 'Active',
      deletedContentTitle: 'Hidden / Deleted Content',
      noDeletedContent: 'No hidden content right now.',
      auditLogTitle: 'Moderation Action History',
      communitiesManage: 'Community Management',
      questsManage: 'Quest Management',
      communitySafety: {
        minorSafe: '15-30 Safe',
        adultOnly: '18+',
      },
      targetTypes: {
        post: 'Post',
        discussion: 'Discussion',
        comment: 'Comment',
        poll: 'Poll',
        user: 'User',
      },
      logReasons: {
        dismissed: 'No violation found',
        suspended: 'Preventive suspension (Demo)',
        unsuspended: 'Account reactivated',
        restored: 'Restored by moderator',
        archived: 'Archived by moderation',
        unarchived: 'Reactivated',
        seedVerified: 'Verified compliant with UNFILTERED courtesy guidelines.',
      },
    },
    modals: {
      createTitle: 'Create on VIBE',
      tabPost: 'Post',
      tabQuest: 'Quest',
      tabPoll: 'Poll',
      tabDiscussion: 'Topic',
      pollCreatorTitle: 'New UNFILTERED Poll',
      pollQuestionLabel: 'Poll question',
      pollQuestionPlaceholder: 'e.g. Which format do you prefer for Thursday creative workshops?',
      pollContextLabel: 'Context note (optional)',
      pollContextPlaceholder: 'Briefly share the goal or framing behind this poll...',
      pollOptionsLabel: 'Answer choices (2 to 6)',
      pollOptionPlaceholder: 'Choice',
      addPollOption: 'Add an answer',
      removePollOption: 'Remove this answer',
      pollCategoryLabel: 'Category',
      pollDurationLabel: 'Publication duration',
      pollVisibilityLabel: 'Results visibility',
      pollVisibilityAfterVote: 'After voting',
      pollVisibilityAfterVoteHint: 'Hides percentages until members vote to avoid bias.',
      pollVisibilityImmediate: 'Immediately',
      pollVisibilityImmediateHint: 'Displays live progress as soon as published.',
      previewPoll: 'Preview',
      editPoll: 'Edit',
      publishPoll: 'Publish poll',
      publishingPoll: 'Publishing…',
      pollPreviewBanner: 'Live preview as it will appear in UNFILTERED',
      pollPublishedToast: 'Poll published to UNFILTERED!',
      pollCreatorAttribution: 'Published by',
      pollAntiAbuseHint: 'Safety active: no external links, max 3 polls / 10 min.',
      questTitleLabel: 'Quest title',
      questDescLabel: 'Quest summary',
      questDetailedDescLabel: 'Detailed description (details page)',
      questDetailedDescPlaceholder: 'Explain the context, step-by-step flow, and expected creative outcome...',
      questScopeLabel: 'Scope',
      questDifficultyLabel: 'Difficulty',
      questCategoryLabel: 'Category',
      questDurationLabel: 'Duration',
      questObjectiveLabel: 'Measurable objective',
      questObjectivePlaceholder: 'e.g. 3 sketches completed or 2 urban photos',
      questTargetStepsLabel: 'Target steps',
      questConditionsLabel: 'Success conditions (1 per line)',
      questConditionsPlaceholder: 'Join the quest\nComplete the required steps\nShare a positive reflection',
      defaultQuestCategory: 'Community',
      questModeLabel: 'Mission format',
      questModeSolo: 'Solo Quest',
      questModeCollective: 'Collective Quest',
      collectiveCadenceLabel: 'Collective cadence',
      collectiveCommunityLabel: 'Community',
      collectiveTeamNameLabel: 'Team name',
      collectiveTeamNamePlaceholder: 'e.g. Horizon Studio or Synth Collective',
      collectiveInvitesLabel: 'Invite community members',
      collectiveNoMembersHint: 'No other members available in this community right now.',
      collectiveCreateHint: 'Invited members receive a direct SIDEQUEST invitation and can contribute together.',
      discussionCategoryLabel: 'Debate category',
      discussionTitleLabel: 'Discussion topic',
      discussionPromptLabel: 'Opening prompt',
      sensitivityLabel: 'Audience',
      sensitivityStandard: 'All ages (15-30)',
      sensitivityMature: 'Mature topic (18-30 only)',
      cancel: 'Cancel',
      submit: 'Publish',
      reportTitle: 'Report Content',
      reportReasonLabel: 'Reason',
      reportReasons: {
        harassment: 'Harassment or disrespectful behavior',
        spam: 'Spam or unsolicited promotion',
        unsafe_minor: 'Safety risk for minor user (15-17)',
        misinformation: 'Clear misinformation',
      },
      reportDetailsLabel: 'Details (optional)',
      reportDetailsPlaceholder: 'Briefly explain the issue...',
      sendReport: 'Submit report',
    },
    validation: {
      requiredText: 'This field cannot be empty.',
      minLength: 'Please write at least 8 characters.',
      selectCommunity: 'Please select a community.',
      questTitleShort: 'Quest title must be at least 5 characters.',
      questObjectiveRequired: 'Describe a measurable objective (at least 3 characters).',
      questCategoryRequired: 'Please select a quest category.',
      questConditionsRequired: 'Add at least one condition required to succeed.',
      collectiveTeamNameRequired: 'Enter a team name (at least 3 characters).',
      collectiveCommunityRequired: 'Please select a community.',
      contributionSummaryShort: 'Describe your verifiable contribution (at least 8 characters).',
      contributionInvalidType: 'Invalid contribution type.',
      missionMessageShort: 'Write a message of at least 2 characters.',
      reportSuccess: 'Report submitted to the moderation queue.',
      unsafeContactInfo:
        'To protect all members (including ages 15-17), emails, phone numbers, and external links are blocked.',
      rateLimitReached: 'Rate limit reached: maximum 5 posts per minute.',
      dmNotAllowed: 'Direct messaging with this member is restricted by safety settings.',
      commentsRestricted:
        'Comments on this post are restricted by the author’s safety settings.',
      pollQuestionRequired: 'Please write a question for your poll.',
      pollQuestionTooShort: 'Poll question must be at least 8 characters.',
      pollQuestionTooLong: 'Poll question cannot exceed 180 characters.',
      pollContextTooLong: 'Context note cannot exceed 200 characters.',
      pollOptionsCountInvalid: 'Add between 2 and 6 answer choices.',
      pollOptionEmpty: 'Every answer choice must contain text.',
      pollOptionTooLong: 'Each answer choice is limited to 80 characters.',
      pollDuplicateOptions: 'Answer choices must be distinct.',
      pollInvalidCategory: 'Please select a valid category.',
      pollInvalidDuration: 'Please select a valid publication duration.',
      pollAbusiveContent:
        'This content violates VIBE respectful community or anti-spam rules.',
      pollRateLimitReached:
        'Anti-spam protection: maximum 3 polls every 10 minutes.',
      pollDuplicateRecent:
        'You recently published a very similar poll.',
      pollSignInRequired:
        'Sign in or select a profile to publish a poll.',
      commentTooLong: 'Comment cannot exceed 500 characters.',
      titleTooShort: 'Topic must be at least 5 characters.',
      titleTooLong: 'Topic cannot exceed 160 characters.',
      promptTooShort: 'Prompt must be at least 8 characters.',
      promptTooLong: 'Prompt cannot exceed 600 characters.',
    },
    pwa: {
      title: 'Install on Mobile (PWA)',
      subtitle: 'Run VIBE as a standalone app on Android or iPhone.',
      installApp: 'Install VIBE App',
      installIOS: 'Install on iPhone / iPad',
      phoneGuideBtn: 'Export to Phone',
      appUrlLabel: 'App URL',
      copyLink: 'Copy link',
      copied: 'Link copied',
      close: 'Close',
      iosStepsTitle: 'Install VIBE on iPhone / Android',
      iosStep1: 'On iPhone (Safari): tap Share, then "Add to Home Screen".',
      iosStep2: 'On Android (Chrome): open menu ⋮, then tap "Install app".',
      androidHint: 'Open this URL on your phone to install it to your home screen.',
      offlineNotice: 'Offline mode — Cached local data active.',
      installedLabel: 'Running in standalone installed mode',
      promptTitle: 'Add VIBE to your home screen',
      promptDesc: 'Launch full-screen with offline caching.',
      promptCta: 'Add to Home Screen',
      promptDismiss: 'Dismiss install banner',
    },
    auth: {
      backdropAlt: 'Young creators collaborating together around a bright studio table',
      createAccount: 'Create account',
      signIn: 'Sign in',
      continueGuest: 'Continue as guest',
      backToWelcome: 'Back to welcome',
      signInTitle: 'Welcome back to VIBE',
      signInSubtitle: 'Sign in with your handle or pick a demo account.',
      quickAccountsLabel: 'Quick sign in',
      usernameLabel: 'Username',
      usernamePlaceholder: 'e.g. maya.studio',
      passwordLabel: 'Password',
      passwordPlaceholder: '••••••••',
      submitSignIn: 'Sign in',
      registerTitle: 'Join VIBE',
      registerSubtitle: 'Create your account in seconds',
      continueApple: 'Continue with Apple',
      continueGoogle: 'Continue with Google',
      orDivider: 'Or',
      emailOrPhoneLabel: 'Email or phone number',
      emailOrPhonePlaceholder: 'Email or phone number',
      submitSignUp: 'Sign up',
      alreadyHaveAccount: 'Already have an account?',
      noAccountYet: 'No account yet?',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      completeProfileTitle: 'Complete your profile',
      completeProfileSubtitle: 'Add your details to join the community safely.',
      methodPrefix: 'Selected method:',
      methodApple: 'Apple Account',
      methodGoogle: 'Google Account',
      methodEmail: 'Email & password',
      methodPhone: 'Phone & password',
      firstNameLabel: 'First name',
      firstNamePlaceholder: 'e.g. Camille',
      lastNameLabel: 'Last name',
      lastNamePlaceholder: 'e.g. Laurent',
      phoneLabel: 'Phone number',
      phonePlaceholder: 'e.g. +33 6 12 34 56 78',
      submitCompleteProfile: 'Complete registration',
      displayNameLabel: 'Display name',
      displayNamePlaceholder: 'e.g. Camille',
      cityLabel: 'City',
      cityPlaceholder: 'e.g. Lyon',
      birthDateLabel: 'Date of birth (ages 15-30)',
      minorShieldAutoNotice: 'Minor Shield (ages 15-17) will be enabled automatically.',
      interestsLabel: 'Pick at least 2 interests',
      submitRegister: 'Create my account',
      errFirstNameShort: 'Enter your first name (at least 2 characters).',
      errLastNameShort: 'Enter your last name (at least 2 characters).',
      errPhoneInvalid: 'Please enter a valid phone number (at least 8 digits).',
      errDisplayNameShort: 'Enter a display name of at least 2 characters.',
      errUsernameShort: 'Username must be at least 3 characters.',
      errUsernameNotFound: 'No account found for that handle. Pick a profile below or create one.',
      errContactInvalid: 'Please enter a valid email address or phone number.',
      errPasswordShort: 'Password must be at least 6 characters.',
      errAgeRange: 'VIBE is designed for ages 15 to 30.',
      errPickTwoInterests: 'Please select at least 2 interests.',
      welcomeToast: 'Welcome to VIBE!',
      guestToast: 'Browsing in guest mode.',
      signOutBtn: 'Sign out',
      guestModeTag: 'Guest mode',
      signingInGoogle: 'Signing in with Google...',
      errGoogleAuth: 'Google sign-in failed. Please try again.',
      errGooglePopupClosed: 'Google sign-in popup was closed.',
      cloudSyncedTag: 'Cloud synced',
      showcaseSubtitle: 'Discover your creative communities.',
      showcaseFooterText:
        'Join fellow creators, share your passions, and explore new projects.',
      loginHeroTitle: 'Welcome to VIBE',
      loginHeroSubtitle: 'Sign in to reconnect with your community.',
      orContinueEmail: 'or continue with your email',
      emailAddressLabel: 'Email address',
      emailAddressPlaceholder: 'your.email@example.com',
      forgotPassword: 'Forgot password?',
      forgotPasswordHint:
        'Demo tip: enter maya.studio (or maya@vibe.fr) or pick a quick demo profile below.',
      continueCta: 'Continue',
      termsLink: 'Terms of Use',
      privacyLink: 'Privacy',
      legalNotice:
        'VIBE protects ages 15-30 with the Minor Shield, privacy-by-default controls, and active human moderation.',
      membersLabel: 'members',
      tagSynths: 'Synths',
      tagScreenprint: 'Screenprint',
      tagWebDesign: 'Web & Design',
      tagPhoto: 'Photo',
      backLabel: 'Back',
      miniStickerSubtitle: 'Sketchbook club.',
    },
    messages: {
      title: 'Private Messages',
      subtitle: 'Direct chats protected by the 15-17 Minor Shield and your privacy settings.',
      conversationsList: 'Conversations',
      selectConversation: 'Select a conversation to start chatting.',
      backToList: 'Back to conversations',
      searchPlaceholder: 'Search members...',
      emptyConversations: 'No members match your search.',
      emptyThread: 'No messages yet. Say hello to start the conversation.',
      inputPlaceholder: 'Write a thoughtful message...',
      send: 'Send',
      deleteMessage: 'Delete this message',
      deletedPlaceholder: 'Message deleted',
      unreadLabel: 'unread',
      readLabel: 'Read',
      sentLabel: 'Sent',
      canMessageLabel: 'Messaging enabled',
      restrictedLabel: 'Restricted',
      minorShieldNotice:
        'Minor Shield (15-17): only approved mutual friends can send private messages to this account.',
      mutualsOnlyNotice:
        'This member only accepts private messages from mutual friends or approved community members.',
      blockedNotice:
        'Messaging is disabled because one of your accounts has blocked the other.',
      suspendedNotice:
        'Messaging is unavailable because this account is currently suspended.',
      reportUser: 'Report user',
      pickEmoji: 'Insert emoji',
      attachMedia: 'Attach studio clip',
      recordVoice: 'Attach voice note',
      snippetStudio: '🎵 [Synth loop · 92 BPM]',
      snippetVoice: '🎙️ [Voice note · 0:12]',
      minorShieldBadge: 'Minor Shield',
      attachPhoto: 'Photo / Image',
      attachDocument: 'Document',
      removeAttachment: 'Remove attachment',
      downloadDocument: 'Download',
      openImageFullscreen: 'Open photo fullscreen',
      closeLightbox: 'Close preview',
      recordingLabel: 'Recording',
      simulatedMicBadge: 'Simulated mic',
      cancelRecording: 'Cancel recording',
      sendVoiceNote: 'Send voice note',
      playVoiceNote: 'Play voice note',
      pauseVoiceNote: 'Pause voice note',
      voiceNoteLabel: 'Voice note',
      emojiSearchPlaceholder: 'Search emoji...',
      emojiNoResults: 'No emojis found.',
      reactToMessage: 'React to this message',
      moreReactions: 'All emojis',
      fileTooLargeError: 'File is too large (max 15 MB).',
      micBlockedBanner:
        'Microphone blocked in preview — open the site in a new tab to record your voice',
      openFullscreenTab: 'Open fullscreen',
      dismissBanner: 'Dismiss microphone notice',
      voiceCaptureError: 'No audio was captured. Record for at least 1 second.',
      voicePlaybackError: 'Unable to play this voice note on this device.',
      filterAll: 'All',
      filterUnread: 'Unread',
      filterOnline: 'Online',
      clearSearch: 'Clear search',
      pinnedSection: 'Pinned',
      allSection: 'Chats',
      pinConversation: 'Pin conversation',
      unpinConversation: 'Unpin conversation',
      muteConversation: 'Mute notifications',
      unmuteConversation: 'Unmute notifications',
      mutedBadge: 'Muted',
      emptyUnreadFilter: 'No unread conversations.',
      emptyOnlineFilter: 'No contacts online right now.',
      onlineStatus: 'Online',
      offlineStatus: 'Offline',
      typingStatus: 'Typing...',
      lastSeenPrefix: 'Last seen',
      realtimeConnected: 'Live',
      realtimeConnecting: 'Connecting...',
      realtimeReconnecting: 'Reconnecting...',
      realtimeOffline: 'Offline',
      viewProfile: 'View profile',
      conversationSettings: 'Chat info & settings',
      closeDrawer: 'Close info panel',
      pinnedMessagesTitle: 'Pinned messages',
      noPinnedMessages: 'No pinned messages yet.',
      sharedMediaTitle: 'Shared media',
      noSharedMedia: 'No shared photos, videos, or documents yet.',
      blockUser: 'Block member',
      unblockUser: 'Unblock member',
      safetyTitle: 'Safety & privacy',
      deliveredLabel: 'Delivered',
      editedTag: '(edited)',
      replyAction: 'Reply',
      replyingToLabel: 'Replying to',
      cancelReply: 'Cancel reply',
      editAction: 'Edit',
      editingMessageLabel: 'Editing message',
      saveEdit: 'Save',
      cancelEdit: 'Cancel edit',
      copyAction: 'Copy',
      copiedToast: 'Message copied.',
      forwardAction: 'Forward',
      forwardedTag: 'Forwarded from',
      forwardTitle: 'Forward message',
      forwardSearchPlaceholder: 'Choose an eligible member...',
      forwardEmpty: 'No eligible recipients available.',
      forwardedToast: 'Message forwarded.',
      pinAction: 'Pin',
      pinnedBadge: 'Pinned',
      unpinAction: 'Unpin',
      messageActionsMenu: 'Message actions',
      attachVideo: 'Video',
      attachVibePost: 'VIBE Post',
      sharePostTitle: 'Share a VIBE post',
      sharePostSearch: 'Search posts...',
      sharePostEmpty: 'No posts available.',
      unsupportedFileError: 'Unsupported or invalid file type.',
      uploadingMedia: 'Uploading media...',
      uploadFailedError: 'Media upload failed.',
      stopAndPreview: 'Stop & preview',
      previewVoiceTitle: 'Voice note preview',
      reRecordVoice: 'Re-record',
      playbackSpeedLabel: 'Playback speed',
      memberSince: 'VIBE Member',
      interestsLabel: 'Interests',
      communitiesLabel: 'Communities',
      profileRestrictedNotice:
        'This member limits full profile visibility according to their privacy settings.',
      closeModal: 'Close',
    },
  },
};
