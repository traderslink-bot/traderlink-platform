import { memberAiAnalysisMigration } from "./migrations/0232_platform_member_ai_analysis";
import { newsArticleIngestionMembershipsMigration } from "@/src/modules/news/server/database/migrations/0227_news_article_ingestion_memberships";
import { newsAccountFiltersAndSavedViewsMigration } from "@/src/modules/news/server/database/migrations/0221_news_account_filters_and_saved_views";
import { traderLinkCommunityStatsForwardCheckpointsMigration } from "@/src/modules/communities/server/database/migrations/0217_traderlink_community_stats_forward_checkpoints";
import { platformPremiumCurrentAccessEventsMigration } from "./migrations/0216_platform_premium_current_access_events";
import { traderLinkCommunityStatsAttributionMigration } from "@/src/modules/communities/server/database/migrations/0215_traderlink_community_stats_attribution";
import { traderLinkCommunityStatsMigration } from "@/src/modules/communities/server/database/migrations/0173_traderlink_community_stats";
import { traderLinkCommunityStatsHistoryMigration } from "@/src/modules/communities/server/database/migrations/0174_traderlink_community_stats_history";
import { traderLinkCommunitySharedAlertsMigration } from "@/src/modules/communities/server/database/migrations/0171_traderlink_community_shared_alerts";
import { traderLinkCommunitySharedAlertIndividualsMigration } from "@/src/modules/communities/server/database/migrations/0177_traderlink_community_shared_alert_individuals";
import { traderLinkCommunityBrandedFeedsMigration } from "@/src/modules/communities/server/database/migrations/0177_traderlink_community_branded_feeds";
import { traderLinkCommunityDestinationTemplatesMigration } from "@/src/modules/communities/server/database/migrations/0199_traderlink_community_destination_templates";
import { traderLinkCommunityDestinationGroupsMigration } from "@/src/modules/communities/server/database/migrations/0200_traderlink_community_destination_groups";
import { platformPaidCorePartnerPrerequisitesMigration } from "@/src/modules/platform/server/database/migrations/0190_platform_paid_core_partner_prerequisites";
import { platformPaidPartnerRetainedEvidenceMigration } from "@/src/modules/platform/server/database/migrations/0196_platform_paid_partner_retained_evidence";
import { platformPaidPartnerRetentionSuccessorsMigration } from "@/src/modules/platform/server/database/migrations/0197_platform_paid_partner_retention_successors";
import { platformPaidPartnerIdentifyingSourceDeleteGuardMigration } from "@/src/modules/platform/server/database/migrations/0198_platform_paid_partner_identifying_source_delete_guard";
import { platformErasureTextSuccessorMigration } from "@/src/modules/platform/server/database/migrations/0204_platform_erasure_text_successors";
import { seed } from "@/src/modules/platform/server/database/migrations/0205_platform_paid_partner_retained_principal_seed";
import { platformPaidPartnerConsentInspectionMigration } from "@/src/modules/platform/server/database/migrations/0206_platform_paid_partner_consent_inspection";
import { platformPaidWhopCoverageEvidenceMigration } from "@/src/modules/platform/server/database/migrations/0208_platform_paid_whop_coverage_evidence";
import { platformPaidStripeConnectBillingMigration } from "@/src/modules/platform/server/database/migrations/0209_platform_paid_stripe_connect_billing";
import { platformPaidPartnerGatewaySessionMigration } from "@/src/modules/platform/server/database/migrations/0210_platform_paid_partner_gateway_session";
import { platformPaidStripeReauthorizationMigration } from "@/src/modules/platform/server/database/migrations/0211_platform_paid_stripe_reauthorization";
import { platformPaidStripeCheckoutReviewedVersionMigration } from "@/src/modules/platform/server/database/migrations/0212_platform_paid_stripe_checkout_reviewed_version";
import { watchlistFreeChatOwnerCopyMigration } from "./migrations/0213_watchlist_free_chat_owner_copy";
import { platformHomePagePreferenceMigration } from "./migrations/0214_platform_home_page_preference";
import { traderLinkCommunitiesIdentityPermissionsMigration } from "@/src/modules/communities/server/database/migrations/0121_traderlink_communities_identity_permissions";
import { traderLinkCommunitiesPartnerPlatformMigration } from "@/src/modules/communities/server/database/migrations/0122_traderlink_communities_partner_platform";
import { traderLinkCommunitiesDiscordFeatureAccessMigration } from "@/src/modules/communities/server/database/migrations/0123_traderlink_communities_discord_feature_access";
import { traderLinkCommunitiesServerWatchlistsMigration } from "@/src/modules/communities/server/database/migrations/0124_traderlink_communities_server_watchlists";
import { traderLinkCommunitiesWorkspaceToolsMigration } from "@/src/modules/communities/server/database/migrations/0126_traderlink_communities_workspace_tools";
import { traderLinkCommunitiesCoachingWorkspaceMigration } from "@/src/modules/communities/server/database/migrations/0127_traderlink_communities_coaching_workspace";
import { traderLinkCommunitiesCoachingProgramsMigration } from "@/src/modules/communities/server/database/migrations/0128_traderlink_communities_coaching_programs";
import { traderLinkCommunitiesCoachingPlanBuilderMigration } from "@/src/modules/communities/server/database/migrations/0129_traderlink_communities_coaching_plan_builder";
import { traderLinkCommunitiesCoachingServiceMeasurementMigration } from "@/src/modules/communities/server/database/migrations/0130_traderlink_communities_coaching_service_measurement";
import { traderLinkCommunitiesReviewCoachingSectionsMigration } from "@/src/modules/communities/server/database/migrations/0131_traderlink_communities_review_coaching_sections";
import { traderLinkCommunitiesReviewWorkflowMigration } from "@/src/modules/communities/server/database/migrations/0143_traderlink_communities_review_workflow";
import { traderLinkCommunitiesReviewWorkspaceMetadataMigration } from "@/src/modules/communities/server/database/migrations/0144_traderlink_communities_review_workspace_metadata";
import { traderLinkCommunitiesCoachingDeliveryWorkflowMigration } from "@/src/modules/communities/server/database/migrations/0145_traderlink_communities_coaching_delivery_workflow";
import { platformCoachingCommissionTermsMigration } from "./migrations/0159_platform_coaching_commission_terms";
import { platformCoachingReviewRequestAcceptanceMigration } from "./migrations/0160_platform_coaching_review_request_acceptance";
import { platformCoachingContentDeliveryReceiptsMigration } from "./migrations/0161_platform_coaching_content_delivery_receipts";
import { platformCoachingDeliveryAttemptHistoryMigration } from "./migrations/0162_platform_coaching_delivery_attempt_history";
import { platformCommunityPublicationFeedbackMigration } from "./migrations/0163_platform_community_publication_feedback";
import { platformCoachingDeletionArchivesMigration } from "./migrations/0164_platform_coaching_deletion_archives";
import {platformCommunityDestinationPublishersMigration} from "./migrations/0168_platform_community_destination_publishers";
import {platformCommunityRemovalRecoveryMigration} from "./migrations/0169_platform_community_removal_recovery";
import {platformCommunityPublicationRevisionActionsMigration} from "./migrations/0170_platform_community_publication_revision_actions";
import {traderLinkCoachingDirectPaymentsMigration} from "@/src/modules/communities/server/database/migrations/0180_traderlink_coaching_direct_payments";
import {traderLinkCoachingIndependentStorageMigration} from "@/src/modules/communities/server/database/migrations/0181_traderlink_coaching_independent_storage";
import {traderLinkCommunityAdmissionMigration} from "@/src/modules/communities/server/database/migrations/0182_traderlink_community_admission";
import {traderLinkCoachingMailboxMigration} from "@/src/modules/communities/server/database/migrations/0188_traderlink_coaching_mailbox";
import {traderLinkCoachingMessageSubjectsMigration} from "@/src/modules/communities/server/database/migrations/0191_traderlink_coaching_message_subjects";
import {traderLinkCoachingTradeEvaluationTemplatesMigration} from "@/src/modules/communities/server/database/migrations/0192_traderlink_coaching_trade_evaluation_templates";
import {traderLinkCoachingProfilePhotosMigration} from "@/src/modules/communities/server/database/migrations/0193_traderlink_coaching_profile_photos";
import {traderLinkCoachingReviewSelectionLifecycleMigration} from "@/src/modules/communities/server/database/migrations/0194_traderlink_coaching_review_selection_lifecycle";
import { dailyTradeAnalyzerAlpacaCacheMigration } from "@/src/modules/level-analysis/server/database/migrations/0186_daily_trade_analyzer_alpaca_cache";
import { journalChartEntriesMigration } from "@/src/modules/journal/server/database/migrations/0187_journal_chart_entries";
import { watchlistIndicatorsVisibilityMigration } from "./migrations/0222_watchlist_indicators_visibility";
import { watchlistTraderNotesNotificationsMigration } from "./migrations/0220_watchlist_trader_notes_notifications";
import { watchlistMaskedAddedDateMigration } from "./migrations/0219_watchlist_masked_added_date";
import { watchlistRowVisibilityMigration } from "./migrations/0218_watchlist_row_visibility";
import { newsGeneralMarketNewsMigration } from "@/src/modules/news/server/database/migrations/0185_news_general_market_news";
import { platformAccountErasureRecoveryMigration } from "./migrations/0183_platform_account_erasure_recovery";
import { platformWatchlistUsageUserRecentMigration } from "./migrations/0184_platform_watchlist_usage_user_recent";
import { platformDiscordIdentityReleaseMigration } from "./migrations/0176_platform_discord_identity_release";
import { platformProfileNameMigration } from "./migrations/0175_platform_profile_name";
import { platformLoginIdentityProfilesMigration } from "./migrations/0172_platform_login_identity_profiles";
import { platformMembershipAddonAmendmentsMigration } from "./migrations/0167_platform_membership_addon_amendments";
import { platformMultiProviderLoginMigration } from "./migrations/0166_platform_multi_provider_login";
import { platformMembershipUnifiedEditorMigration } from "./migrations/0165_platform_membership_unified_editor";
import { platformMembershipFeatureCopyMigration } from "./migrations/0157_platform_membership_feature_copy";
import { platformMemberPrivateWatchlistsMigration } from "./migrations/0158_platform_member_private_watchlists";
import { platformPrivateWatchlistNamedListsMigration } from "./migrations/0226_platform_private_watchlist_named_lists";
import { platformWatchlistPremiumSupportResistanceMigration } from './migrations/0156_platform_watchlist_premium_support_resistance';
import { platformWatchlistPremiumAccessControlsMigration } from "./migrations/0155_platform_watchlist_premium_access_controls";
import { platformPremiumSwingPlanAuthorshipMigration } from "./migrations/0154_platform_premium_swing_plan_authorship";
import { platformWatchlistCategoryMoveNotificationsMigration } from "./migrations/0153_platform_watchlist_category_move_notifications";
import { platformWatchlistNotificationUpdateContextMigration } from "./migrations/0152_platform_watchlist_notification_update_context";
import { platformWatchlistXPublicationsMigration } from "./migrations/0151_platform_watchlist_x_publications";
import { watchlistFreeChatMigration } from "./migrations/0149_watchlist_free_chat";
import { watchlistPotentialGainPostsMigration } from "./migrations/0147_watchlist_potential_gain_posts";
import { platformMembershipPlatformMigration } from "./migrations/0148_platform_membership_platform";
import { platformMembershipGenerationAllowancesMigration } from "./migrations/0150_platform_membership_generation_allowances";
import { watchlistOwnerReviewNotificationsMigration } from "./migrations/0146_watchlist_owner_review_notifications";
import { platformPremiumSwingIdeaVisitEventsMigration } from "./migrations/0139_platform_premium_swing_idea_visit_events";
import { newsMarketHaltDiscordDeliveriesMigration } from "@/src/modules/news/server/database/migrations/0140_news_market_halt_discord_deliveries";
import { newsReverseSplitAlertsMigration } from "@/src/modules/news/server/database/migrations/0142_news_reverse_split_alerts";
import { platformWatchlistPublicationNotificationsMigration } from "./migrations/0137_platform_watchlist_publication_notifications";
import { platformWatchlistNotificationActionIdentityMigration } from "./migrations/0138_platform_watchlist_notification_action_identity";
import { journalAccountBoundaryMigration } from "@/src/modules/journal/server/database/migrations/0002_journal_account_boundary";
import { journalImportEvidenceMigration } from "@/src/modules/journal/server/database/migrations/0003_journal_import_evidence";
import { journalExecutionLedgerMigration } from "@/src/modules/journal/server/database/migrations/0004_journal_execution_ledger";
import { journalDataDecisionsMigration } from "@/src/modules/journal/server/database/migrations/0005_journal_data_decisions";
import { journalRoundTripProjectionMigration } from "@/src/modules/journal/server/database/migrations/0006_journal_round_trip_projection";
import { journalAnnotationsMigration } from "@/src/modules/journal/server/database/migrations/0007_journal_annotations";
import { journalLevelAnalysisLinksMigration } from "@/src/modules/journal/server/database/migrations/0011_journal_level_analysis_links";
import { journalImportOperationsMigration } from "@/src/modules/journal/server/database/migrations/0020_journal_import_operations";
import { journalTradeTrackingAndReconciliationMigration } from "@/src/modules/journal/server/database/migrations/0021_journal_trade_tracking_and_reconciliation";
import { journalTradingDayReviewsMigration } from "@/src/modules/journal/server/database/migrations/0022_journal_trading_day_reviews";
import { moomooExecutionImportFoundationMigration } from "@/src/modules/journal/server/database/migrations/0047_moomoo_execution_import_foundation";
import { journalRuleReviewNotesMigration } from "@/src/modules/journal/server/database/migrations/0052_journal_rule_review_notes";
import { journalAiImportRepairMigration } from "@/src/modules/journal/server/database/migrations/0054_journal_ai_import_repair";
import { journalAiChatTradeStyleSourceMigration } from "@/src/modules/journal/server/database/migrations/0057_journal_ai_chat_trade_style_source";
import { journalRuleIdeasMigration } from "@/src/modules/journal/server/database/migrations/0061_journal_rule_ideas";
import { journalMultiTrackerStatementImportsMigration } from "@/src/modules/journal/server/database/migrations/0074_journal_multi_tracker_statement_imports";
import { journalManualEntryFailuresMigration } from "@/src/modules/journal/server/database/migrations/0085_journal_manual_entry_failures";
import { journalDemoTradeDataMigration } from "@/src/modules/journal/server/database/migrations/0095_journal_demo_trade_data";
import { journalDemoPackApplicationsMigration } from "@/src/modules/journal/server/database/migrations/0096_journal_demo_pack_applications";
import { journalDemoMaterializerProvenanceGuardMigration } from "@/src/modules/journal/server/database/migrations/0097_journal_demo_materializer_provenance_guard";
import { journalDemoLifecycleMigration } from "@/src/modules/journal/server/database/migrations/0098_journal_demo_lifecycle";
import { journalDemoAugustProvenanceGuardMigration } from "@/src/modules/journal/server/database/migrations/0122_journal_demo_august_provenance_guard";
import { journalDemoV10ProvenanceGuardMigration } from "@/src/modules/journal/server/database/migrations/0132_journal_demo_v10_provenance_guard";
import { journalWorkspaceTradeLibraryProjectionMigration } from "@/src/modules/journal/server/database/migrations/0100_journal_workspace_trade_library_projection";
import { workspaceTradeLibrarySortFactsMigration } from "@/src/modules/journal/server/database/migrations/0101_workspace_trade_library_sort_facts";
import { workspaceTradeLibraryHoldDurationMigration } from "@/src/modules/journal/server/database/migrations/0102_workspace_trade_library_hold_duration";
import { journalWorkspaceTradeStyleSourceMigration } from "@/src/modules/journal/server/database/migrations/0108_journal_workspace_trade_style_source";
import { journalSharedNotesMigration } from "@/src/modules/journal/server/database/migrations/0111_journal_shared_notes";
import { journalTradingDayTagsMigration } from "@/src/modules/journal/server/database/migrations/0112_journal_trading_day_tags";
import { journalWorkspaceRuleResultsCardMigration } from "@/src/modules/journal/server/database/migrations/0113_journal_workspace_rule_results_card";
import { journalWorkspacePrScannerCardMigration } from "@/src/modules/journal/server/database/migrations/0114_journal_workspace_pr_scanner_card";
import { journalManualFeeInputStateMigration } from "@/src/modules/journal/server/database/migrations/0116_journal_manual_fee_input_state";
import { journalLogicalTradesMigration } from "@/src/modules/journal/server/database/migrations/0118_journal_logical_trades";
import { journalWorkspaceTopTickersCardMigration } from "@/src/modules/journal/server/database/migrations/0120_journal_workspace_top_tickers_card";
import { sharedTradeAnalyzerBetaMigration } from "@/src/modules/level-analysis/server/database/migrations/0119_shared_trade_analyzer_beta";
import { journalAnalyticsSavedViewsMigration } from "@/src/modules/journal-analytics/server/database/migrations/0008_journal_analytics_saved_views";
import { tradeExplorerSavedViewsMigration } from "@/src/modules/journal-analytics/server/database/migrations/0117_trade_explorer_saved_views";
import { tradeExplorerComparisonStudiesMigration } from "@/src/modules/journal-analytics/server/database/migrations/0060_trade_explorer_comparison_studies";
import { levelAnalysisCandleReviewMigration } from "@/src/modules/level-analysis/server/database/migrations/0009_level_analysis_candle_review";
import { levelAnalysisDeliveriesMigration } from "@/src/modules/level-analysis/server/database/migrations/0010_level_analysis_deliveries";
import { dailyTradeYahooAnalyzerMigration } from "@/src/modules/level-analysis/server/database/migrations/0023_daily_trade_yahoo_analyzer";
import { academyProgressMigration } from "@/src/modules/academy/server/database/migrations/0013_academy_progress";
import { watchlistStorageMigration } from "@/src/modules/watchlist/server/database/migrations/0014_watchlist_storage";
import { communityWatchlistsMigration } from "@/src/modules/community/server/database/migrations/0076_community_watchlists";
import { communityWatchlistFollowsMigration } from "@/src/modules/community/server/database/migrations/0082_community_watchlist_follows";
import { communityProfilesMigration } from "@/src/modules/community/server/database/migrations/0086_community_profiles";
import { communityTickerCompanyFactsMigration } from "@/src/modules/community/server/database/migrations/0087_community_ticker_company_facts";
import { newsContentMigration } from "@/src/modules/news/server/database/migrations/0015_news_content";
import { newsPressReleaseDashboardMigration } from "@/src/modules/news/server/database/migrations/0070_news_press_release_dashboard";
import { newsMarketHaltAlertsMigration } from "@/src/modules/news/server/database/migrations/0072_news_market_halt_alerts";
import { newsMarketHaltDailyMutesMigration } from "@/src/modules/news/server/database/migrations/0073_news_market_halt_daily_mutes";
import { newsMarketHaltSchedulerHealthMigration } from "@/src/modules/news/server/database/migrations/0104_news_market_halt_scheduler_health";
import { newsMarketHaltDeliveryLifecycleMigration } from "@/src/modules/news/server/database/migrations/0121_news_market_halt_delivery_lifecycle";
import { newsWeekAheadMigration } from "@/src/modules/news/server/database/migrations/0079_news_week_ahead";
import { affiliateAttributionMigration } from "@/src/modules/affiliate/server/database/migrations/0016_affiliate_attribution";
import { coachWeeklyReviewsMigration } from "@/src/modules/coach/server/database/migrations/0025_coach_weekly_reviews";
import { coachMonthlyReviewsMigration } from "@/src/modules/coach/server/database/migrations/0026_coach_monthly_reviews";
import { coachAiGenerationCostTrackingMigration } from "@/src/modules/coach/server/database/migrations/0027_coach_ai_generation_cost_tracking";
import { coachAiReviewGenerationAttemptsMigration } from "@/src/modules/coach/server/database/migrations/0028_coach_ai_review_generation_attempts";
import { coachAiChatFoundationMigration } from "@/src/modules/coach/server/database/migrations/0029_coach_ai_chat_foundation";
import { coachAiChatProviderControlsMigration } from "@/src/modules/coach/server/database/migrations/0030_coach_ai_chat_provider_controls";
import { coachAiChatSettingChangeDraftsMigration } from "@/src/modules/coach/server/database/migrations/0031_coach_ai_chat_setting_change_drafts";
import { coachAiReviewProviderControlsMigration } from "@/src/modules/coach/server/database/migrations/0032_coach_ai_review_provider_controls";
import { coachAiReviewPeriodsV2Migration } from "@/src/modules/coach/server/database/migrations/0037_coach_ai_review_periods_v2";
import { coachUsEquitiesReviewCalendarsMigration } from "@/src/modules/coach/server/database/migrations/0039_coach_us_equities_review_calendars";
import { coachAiReviewReservationScopeTriggerMigration } from "@/src/modules/coach/server/database/migrations/0041_coach_ai_review_reservation_scope_trigger";
import { coachAiReviewTimingModesMigration } from "@/src/modules/coach/server/database/migrations/0043_coach_ai_review_timing_modes";
import { coachAiReviewSchedulerHealthV2Migration } from "@/src/modules/coach/server/database/migrations/0044_coach_ai_review_scheduler_health_v2";
import { coachAiReviewCachedInputPricingMigration } from "@/src/modules/coach/server/database/migrations/0046_coach_ai_review_cached_input_pricing";
import { coachAiReviewRollingSpendGuardMigration } from "@/src/modules/coach/server/database/migrations/0049_coach_ai_review_rolling_spend_guard";
import { coachAiReviewSubscriberBudgetSafeguardsMigration } from "@/src/modules/coach/server/database/migrations/0050_coach_ai_review_subscriber_budget_safeguards";
import { coachAiReviewCacheWriteAccountingMigration } from "@/src/modules/coach/server/database/migrations/0051_coach_ai_review_cache_write_accounting";
import { coachAiReviewLunaPricingRefreshMigration } from "@/src/modules/coach/server/database/migrations/0062_coach_ai_review_luna_pricing_refresh";
import { coachAiReviewInsightPersistenceMigration } from "@/src/modules/coach/server/database/migrations/0065_coach_ai_review_insight_persistence";
import { coachAiReviewAuthoredOutputMigration } from "@/src/modules/coach/server/database/migrations/0066_coach_ai_review_authored_output";
import { coachAiChatRelationshipMemoryMigration } from "@/src/modules/coach/server/database/migrations/0067_coach_ai_chat_relationship_memory";
import { coachAiChatDeterministicFastPathMigration } from "@/src/modules/coach/server/database/migrations/0068_coach_ai_chat_deterministic_fast_path";
import { coachAiChatLunaDefaultMigration } from "@/src/modules/coach/server/database/migrations/0069_coach_ai_chat_luna_default";
import { journalSwingPositionPlansMigration } from "@/src/modules/journal/server/database/migrations/0075_journal_swing_position_plans";
import { coachAiChatQualityFeedbackMigration } from "@/src/modules/coach/server/database/migrations/0071_coach_ai_chat_quality_feedback";
import { coachAiChatActionDraftsMigration } from "@/src/modules/coach/server/database/migrations/0055_coach_ai_chat_action_drafts";
import { coachAiChatActionExpansionMigration } from "@/src/modules/coach/server/database/migrations/0056_coach_ai_chat_action_expansion";
import { coachAiChatCacheAccountingMigration } from "@/src/modules/coach/server/database/migrations/0058_coach_ai_chat_cache_accounting";

import { platformIdentityMigration } from "./migrations/0001_platform_identity";
import { platformAuthenticationIdentitiesMigration } from "./migrations/0012_platform_authentication_identities";
import { platformDiscordMembershipsMigration } from "./migrations/0017_platform_discord_memberships";
import { platformHostedTransferEventsMigration } from "./migrations/0018_platform_hosted_transfer_events";
import { platformAdministrationMigration } from "./migrations/0019_platform_administration";
import { platformCurrencyPreferencesMigration } from "./migrations/0024_platform_currency_preferences";
import { platformMoomooConnectionsMigration } from "./migrations/0033_platform_moomoo_connections";
import { platformMoomooReconnectionMigration } from "./migrations/0034_platform_moomoo_reconnection";
import { platformReportingCurrencyCoverageMigration } from "./migrations/0035_platform_reporting_currency_coverage";
import { platformWhopAiReviewEntitlementsMigration } from "./migrations/0045_platform_whop_ai_review_entitlements";
import { platformWhopAiReviewReconciliationMigration } from "./migrations/0048_platform_whop_ai_review_reconciliation";
import { platformNotificationsMigration } from "./migrations/0053_platform_notifications";
import { platformNotificationCoverageMigration } from "./migrations/0063_platform_notification_coverage";
import { platformWebPushMigration } from "./migrations/0064_platform_web_push";
import { platformDashboardMemberAccessMigration } from "./migrations/0077_platform_dashboard_member_access";
import { platformSessionClientLabelsMigration } from "./migrations/0078_platform_session_client_labels";
import { platformMarketNewsNotificationsMigration } from "./migrations/0080_platform_market_news_notifications";
import { platformNotificationRemoteDeliveryMigration } from "./migrations/0083_platform_notification_remote_delivery";
import { platformBrokerConnectionAttemptsMigration } from "./migrations/0084_platform_broker_connection_attempts";
import { platformNewsletterOptInMigration } from "./migrations/0088_platform_newsletter_opt_in";
import { platformStockLevelsUsageMigration } from "./migrations/0089_platform_stock_levels_usage";
import { platformStockLevelsSavedMapsMigration } from "./migrations/0090_platform_stock_levels_saved_maps";
import { platformStockLevelsActivityMigration } from "./migrations/0091_platform_stock_levels_activity";
import { platformWatchlistUsageMigration } from "./migrations/0092_platform_watchlist_usage";
import { platformWatchlistUsagePresenceSignalsMigration } from "./migrations/0093_platform_watchlist_usage_presence_signals";
import { platformMoomooOAuthPendingAttemptsMigration } from "./migrations/0094_platform_moomoo_oauth_pending_attempts";
import { platformAppearancePreferencesMigration } from "./migrations/0103_platform_appearance_preferences";
import { platformDefaultDarkAppearanceMigration } from "./migrations/0110_platform_default_dark_appearance";
import { platformWatchlistDailyRecapsMigration } from "./migrations/0133_platform_watchlist_daily_recaps";
import { dailyTradeAnalyzerTrendMomentumHistoryMigration } from "@/src/modules/level-analysis/server/database/migrations/0134_daily_trade_analyzer_trend_momentum_history";
import { dailyTradeAnalyzerManualRetryRequestsMigration } from "@/src/modules/level-analysis/server/database/migrations/0135_daily_trade_analyzer_manual_retry_requests";
import { sharedTradeAnalyzerOwnerExemptionsMigration } from "@/src/modules/level-analysis/server/database/migrations/0136_shared_trade_analyzer_owner_exemptions";
import { platformPnlReportingPreferenceMigration } from "./migrations/0115_platform_pnl_reporting_preference";
import { dailyTradeMoomooAnalyzerMigration } from "@/src/modules/level-analysis/server/database/migrations/0036_daily_trade_moomoo_analyzer";
import { dailyTradeExactTurnoverMigration } from "@/src/modules/level-analysis/server/database/migrations/0038_daily_trade_exact_turnover";
import { dailyTradePathMaterializationMigration } from "@/src/modules/level-analysis/server/database/migrations/0040_daily_trade_path_materialization";
import { dailyTradePatternContextV2Migration } from "@/src/modules/level-analysis/server/database/migrations/0042_daily_trade_pattern_context_v2";
import { dailyTradePatternOccurrencesMigration } from "@/src/modules/level-analysis/server/database/migrations/0059_daily_trade_pattern_occurrences";
import { dailyTradeExecutionMismatchesMigration } from "@/src/modules/level-analysis/server/database/migrations/0099_daily_trade_execution_mismatches";
import {
  type PlatformMigration,
  validatePlatformMigrationManifest,
} from "./platform-migration-contract";

export type PlatformMigrationFileEntry = Readonly<{
  sourcePath: string;
  migration: PlatformMigration;
}>;

export const platformMigrationFileEntries: readonly PlatformMigrationFileEntry[] =
  Object.freeze([
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0001_platform_identity.ts",
      migration: platformIdentityMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0002_journal_account_boundary.ts",
      migration: journalAccountBoundaryMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0003_journal_import_evidence.ts",
      migration: journalImportEvidenceMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0004_journal_execution_ledger.ts",
      migration: journalExecutionLedgerMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0005_journal_data_decisions.ts",
      migration: journalDataDecisionsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0006_journal_round_trip_projection.ts",
      migration: journalRoundTripProjectionMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0007_journal_annotations.ts",
      migration: journalAnnotationsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal-analytics/server/database/migrations/0008_journal_analytics_saved_views.ts",
      migration: journalAnalyticsSavedViewsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0009_level_analysis_candle_review.ts",
      migration: levelAnalysisCandleReviewMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0010_level_analysis_deliveries.ts",
      migration: levelAnalysisDeliveriesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0011_journal_level_analysis_links.ts",
      migration: journalLevelAnalysisLinksMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0012_platform_authentication_identities.ts",
      migration: platformAuthenticationIdentitiesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/academy/server/database/migrations/0013_academy_progress.ts",
      migration: academyProgressMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/watchlist/server/database/migrations/0014_watchlist_storage.ts",
      migration: watchlistStorageMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/news/server/database/migrations/0015_news_content.ts",
      migration: newsContentMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/affiliate/server/database/migrations/0016_affiliate_attribution.ts",
      migration: affiliateAttributionMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0017_platform_discord_memberships.ts",
      migration: platformDiscordMembershipsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0018_platform_hosted_transfer_events.ts",
      migration: platformHostedTransferEventsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0019_platform_administration.ts",
      migration: platformAdministrationMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0020_journal_import_operations.ts",
      migration: journalImportOperationsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0021_journal_trade_tracking_and_reconciliation.ts",
      migration: journalTradeTrackingAndReconciliationMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0022_journal_trading_day_reviews.ts",
      migration: journalTradingDayReviewsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0023_daily_trade_yahoo_analyzer.ts",
      migration: dailyTradeYahooAnalyzerMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0024_platform_currency_preferences.ts",
      migration: platformCurrencyPreferencesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0025_coach_weekly_reviews.ts",
      migration: coachWeeklyReviewsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0026_coach_monthly_reviews.ts",
      migration: coachMonthlyReviewsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0027_coach_ai_generation_cost_tracking.ts",
      migration: coachAiGenerationCostTrackingMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0028_coach_ai_review_generation_attempts.ts",
      migration: coachAiReviewGenerationAttemptsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0029_coach_ai_chat_foundation.ts",
      migration: coachAiChatFoundationMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0030_coach_ai_chat_provider_controls.ts",
      migration: coachAiChatProviderControlsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0031_coach_ai_chat_setting_change_drafts.ts",
      migration: coachAiChatSettingChangeDraftsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0032_coach_ai_review_provider_controls.ts",
      migration: coachAiReviewProviderControlsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0033_platform_moomoo_connections.ts",
      migration: platformMoomooConnectionsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0034_platform_moomoo_reconnection.ts",
      migration: platformMoomooReconnectionMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0035_platform_reporting_currency_coverage.ts",
      migration: platformReportingCurrencyCoverageMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0036_daily_trade_moomoo_analyzer.ts",
      migration: dailyTradeMoomooAnalyzerMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0037_coach_ai_review_periods_v2.ts",
      migration: coachAiReviewPeriodsV2Migration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0038_daily_trade_exact_turnover.ts",
      migration: dailyTradeExactTurnoverMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0039_coach_us_equities_review_calendars.ts",
      migration: coachUsEquitiesReviewCalendarsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0040_daily_trade_path_materialization.ts",
      migration: dailyTradePathMaterializationMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0041_coach_ai_review_reservation_scope_trigger.ts",
      migration: coachAiReviewReservationScopeTriggerMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0042_daily_trade_pattern_context_v2.ts",
      migration: dailyTradePatternContextV2Migration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0043_coach_ai_review_timing_modes.ts",
      migration: coachAiReviewTimingModesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0044_coach_ai_review_scheduler_health_v2.ts",
      migration: coachAiReviewSchedulerHealthV2Migration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0045_platform_whop_ai_review_entitlements.ts",
      migration: platformWhopAiReviewEntitlementsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0046_coach_ai_review_cached_input_pricing.ts",
      migration: coachAiReviewCachedInputPricingMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0047_moomoo_execution_import_foundation.ts",
      migration: moomooExecutionImportFoundationMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0048_platform_whop_ai_review_reconciliation.ts",
      migration: platformWhopAiReviewReconciliationMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0049_coach_ai_review_rolling_spend_guard.ts",
      migration: coachAiReviewRollingSpendGuardMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0050_coach_ai_review_subscriber_budget_safeguards.ts",
      migration: coachAiReviewSubscriberBudgetSafeguardsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0051_coach_ai_review_cache_write_accounting.ts",
      migration: coachAiReviewCacheWriteAccountingMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0052_journal_rule_review_notes.ts",
      migration: journalRuleReviewNotesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0053_platform_notifications.ts",
      migration: platformNotificationsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0054_journal_ai_import_repair.ts",
      migration: journalAiImportRepairMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0055_coach_ai_chat_action_drafts.ts",
      migration: coachAiChatActionDraftsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0056_coach_ai_chat_action_expansion.ts",
      migration: coachAiChatActionExpansionMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0057_journal_ai_chat_trade_style_source.ts",
      migration: journalAiChatTradeStyleSourceMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0058_coach_ai_chat_cache_accounting.ts",
      migration: coachAiChatCacheAccountingMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0059_daily_trade_pattern_occurrences.ts",
      migration: dailyTradePatternOccurrencesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal-analytics/server/database/migrations/0060_trade_explorer_comparison_studies.ts",
      migration: tradeExplorerComparisonStudiesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0061_journal_rule_ideas.ts",
      migration: journalRuleIdeasMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0062_coach_ai_review_luna_pricing_refresh.ts",
      migration: coachAiReviewLunaPricingRefreshMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0063_platform_notification_coverage.ts",
      migration: platformNotificationCoverageMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0064_platform_web_push.ts",
      migration: platformWebPushMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0065_coach_ai_review_insight_persistence.ts",
      migration: coachAiReviewInsightPersistenceMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0066_coach_ai_review_authored_output.ts",
      migration: coachAiReviewAuthoredOutputMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0067_coach_ai_chat_relationship_memory.ts",
      migration: coachAiChatRelationshipMemoryMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0068_coach_ai_chat_deterministic_fast_path.ts",
      migration: coachAiChatDeterministicFastPathMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0069_coach_ai_chat_luna_default.ts",
      migration: coachAiChatLunaDefaultMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/news/server/database/migrations/0070_news_press_release_dashboard.ts",
      migration: newsPressReleaseDashboardMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/coach/server/database/migrations/0071_coach_ai_chat_quality_feedback.ts",
      migration: coachAiChatQualityFeedbackMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/news/server/database/migrations/0072_news_market_halt_alerts.ts",
      migration: newsMarketHaltAlertsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/news/server/database/migrations/0073_news_market_halt_daily_mutes.ts",
      migration: newsMarketHaltDailyMutesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0074_journal_multi_tracker_statement_imports.ts",
      migration: journalMultiTrackerStatementImportsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0075_journal_swing_position_plans.ts",
      migration: journalSwingPositionPlansMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/community/server/database/migrations/0076_community_watchlists.ts",
      migration: communityWatchlistsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0077_platform_dashboard_member_access.ts",
      migration: platformDashboardMemberAccessMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0078_platform_session_client_labels.ts",
      migration: platformSessionClientLabelsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/news/server/database/migrations/0079_news_week_ahead.ts",
      migration: newsWeekAheadMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0080_platform_market_news_notifications.ts",
      migration: platformMarketNewsNotificationsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/community/server/database/migrations/0082_community_watchlist_follows.ts",
      migration: communityWatchlistFollowsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0083_platform_notification_remote_delivery.ts",
      migration: platformNotificationRemoteDeliveryMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0084_platform_broker_connection_attempts.ts",
      migration: platformBrokerConnectionAttemptsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0085_journal_manual_entry_failures.ts",
      migration: journalManualEntryFailuresMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/community/server/database/migrations/0086_community_profiles.ts",
      migration: communityProfilesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/community/server/database/migrations/0087_community_ticker_company_facts.ts",
      migration: communityTickerCompanyFactsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0088_platform_newsletter_opt_in.ts",
      migration: platformNewsletterOptInMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0089_platform_stock_levels_usage.ts",
      migration: platformStockLevelsUsageMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0090_platform_stock_levels_saved_maps.ts",
      migration: platformStockLevelsSavedMapsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0091_platform_stock_levels_activity.ts",
      migration: platformStockLevelsActivityMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0092_platform_watchlist_usage.ts",
      migration: platformWatchlistUsageMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0093_platform_watchlist_usage_presence_signals.ts",
      migration: platformWatchlistUsagePresenceSignalsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0094_platform_moomoo_oauth_pending_attempts.ts",
      migration: platformMoomooOAuthPendingAttemptsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0095_journal_demo_trade_data.ts",
      migration: journalDemoTradeDataMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0096_journal_demo_pack_applications.ts",
      migration: journalDemoPackApplicationsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0097_journal_demo_materializer_provenance_guard.ts",
      migration: journalDemoMaterializerProvenanceGuardMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0098_journal_demo_lifecycle.ts",
      migration: journalDemoLifecycleMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0099_daily_trade_execution_mismatches.ts",
      migration: dailyTradeExecutionMismatchesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0103_platform_appearance_preferences.ts",
      migration: platformAppearancePreferencesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/news/server/database/migrations/0104_news_market_halt_scheduler_health.ts",
      migration: newsMarketHaltSchedulerHealthMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0100_journal_workspace_trade_library_projection.ts",
      migration: journalWorkspaceTradeLibraryProjectionMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0101_workspace_trade_library_sort_facts.ts",
      migration: workspaceTradeLibrarySortFactsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0102_workspace_trade_library_hold_duration.ts",
      migration: workspaceTradeLibraryHoldDurationMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0108_journal_workspace_trade_style_source.ts",
      migration: journalWorkspaceTradeStyleSourceMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0110_platform_default_dark_appearance.ts",
      migration: platformDefaultDarkAppearanceMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0111_journal_shared_notes.ts",
      migration: journalSharedNotesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0112_journal_trading_day_tags.ts",
      migration: journalTradingDayTagsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0113_journal_workspace_rule_results_card.ts",
      migration: journalWorkspaceRuleResultsCardMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0114_journal_workspace_pr_scanner_card.ts",
      migration: journalWorkspacePrScannerCardMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0115_platform_pnl_reporting_preference.ts",
      migration: platformPnlReportingPreferenceMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0116_journal_manual_fee_input_state.ts",
      migration: journalManualFeeInputStateMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal-analytics/server/database/migrations/0117_trade_explorer_saved_views.ts",
      migration: tradeExplorerSavedViewsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0118_journal_logical_trades.ts",
      migration: journalLogicalTradesMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0119_shared_trade_analyzer_beta.ts",
      migration: sharedTradeAnalyzerBetaMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0120_journal_workspace_top_tickers_card.ts",
      migration: journalWorkspaceTopTickersCardMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/news/server/database/migrations/0121_news_market_halt_delivery_lifecycle.ts",
      migration: newsMarketHaltDeliveryLifecycleMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0122_journal_demo_august_provenance_guard.ts",
      migration: journalDemoAugustProvenanceGuardMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/journal/server/database/migrations/0132_journal_demo_v10_provenance_guard.ts",
      migration: journalDemoV10ProvenanceGuardMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/platform/server/database/migrations/0133_platform_watchlist_daily_recaps.ts",
      migration: platformWatchlistDailyRecapsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0134_daily_trade_analyzer_trend_momentum_history.ts",
      migration: dailyTradeAnalyzerTrendMomentumHistoryMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0135_daily_trade_analyzer_manual_retry_requests.ts",
      migration: dailyTradeAnalyzerManualRetryRequestsMigration,
    }),
    Object.freeze({
      sourcePath: "src/modules/level-analysis/server/database/migrations/0136_shared_trade_analyzer_owner_exemptions.ts",
      migration: sharedTradeAnalyzerOwnerExemptionsMigration,
    }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0137_platform_watchlist_publication_notifications.ts", migration: platformWatchlistPublicationNotificationsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0138_platform_watchlist_notification_action_identity.ts", migration: platformWatchlistNotificationActionIdentityMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0139_platform_premium_swing_idea_visit_events.ts", migration: platformPremiumSwingIdeaVisitEventsMigration }),
    Object.freeze({ sourcePath: "src/modules/news/server/database/migrations/0140_news_market_halt_discord_deliveries.ts", migration: newsMarketHaltDiscordDeliveriesMigration }),
    Object.freeze({ sourcePath: "src/modules/news/server/database/migrations/0142_news_reverse_split_alerts.ts", migration: newsReverseSplitAlertsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0146_watchlist_owner_review_notifications.ts", migration: watchlistOwnerReviewNotificationsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0147_watchlist_potential_gain_posts.ts", migration: watchlistPotentialGainPostsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0148_platform_membership_platform.ts", migration: platformMembershipPlatformMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0149_watchlist_free_chat.ts", migration: watchlistFreeChatMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0150_platform_membership_generation_allowances.ts", migration: platformMembershipGenerationAllowancesMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0151_platform_watchlist_x_publications.ts", migration: platformWatchlistXPublicationsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0152_platform_watchlist_notification_update_context.ts", migration: platformWatchlistNotificationUpdateContextMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0153_platform_watchlist_category_move_notifications.ts", migration: platformWatchlistCategoryMoveNotificationsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0154_platform_premium_swing_plan_authorship.ts", migration: platformPremiumSwingPlanAuthorshipMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0155_platform_watchlist_premium_access_controls.ts", migration: platformWatchlistPremiumAccessControlsMigration }),
    Object.freeze({sourcePath:"src/modules/platform/server/database/migrations/0156_platform_watchlist_premium_support_resistance.ts",migration:platformWatchlistPremiumSupportResistanceMigration}),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0157_platform_membership_feature_copy.ts", migration: platformMembershipFeatureCopyMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0158_platform_member_private_watchlists.ts", migration: platformMemberPrivateWatchlistsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0165_platform_membership_unified_editor.ts", migration: platformMembershipUnifiedEditorMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0166_platform_multi_provider_login.ts", migration: platformMultiProviderLoginMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0167_platform_membership_addon_amendments.ts", migration: platformMembershipAddonAmendmentsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0172_platform_login_identity_profiles.ts", migration: platformLoginIdentityProfilesMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0175_platform_profile_name.ts", migration: platformProfileNameMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0176_platform_discord_identity_release.ts", migration: platformDiscordIdentityReleaseMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0183_platform_account_erasure_recovery.ts", migration: platformAccountErasureRecoveryMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0184_platform_watchlist_usage_user_recent.ts", migration: platformWatchlistUsageUserRecentMigration }),
    Object.freeze({ sourcePath: "src/modules/news/server/database/migrations/0185_news_general_market_news.ts", migration: newsGeneralMarketNewsMigration }),
    Object.freeze({ sourcePath: "src/modules/level-analysis/server/database/migrations/0186_daily_trade_analyzer_alpaca_cache.ts", migration: dailyTradeAnalyzerAlpacaCacheMigration }),
    Object.freeze({ sourcePath: "src/modules/journal/server/database/migrations/0187_journal_chart_entries.ts", migration: journalChartEntriesMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0121_traderlink_communities_identity_permissions.ts", migration: traderLinkCommunitiesIdentityPermissionsMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0122_traderlink_communities_partner_platform.ts", migration: traderLinkCommunitiesPartnerPlatformMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0123_traderlink_communities_discord_feature_access.ts", migration: traderLinkCommunitiesDiscordFeatureAccessMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0124_traderlink_communities_server_watchlists.ts", migration: traderLinkCommunitiesServerWatchlistsMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0126_traderlink_communities_workspace_tools.ts", migration: traderLinkCommunitiesWorkspaceToolsMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0127_traderlink_communities_coaching_workspace.ts", migration: traderLinkCommunitiesCoachingWorkspaceMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0128_traderlink_communities_coaching_programs.ts", migration: traderLinkCommunitiesCoachingProgramsMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0129_traderlink_communities_coaching_plan_builder.ts", migration: traderLinkCommunitiesCoachingPlanBuilderMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0130_traderlink_communities_coaching_service_measurement.ts", migration: traderLinkCommunitiesCoachingServiceMeasurementMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0131_traderlink_communities_review_coaching_sections.ts", migration: traderLinkCommunitiesReviewCoachingSectionsMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0143_traderlink_communities_review_workflow.ts", migration: traderLinkCommunitiesReviewWorkflowMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0144_traderlink_communities_review_workspace_metadata.ts", migration: traderLinkCommunitiesReviewWorkspaceMetadataMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0145_traderlink_communities_coaching_delivery_workflow.ts", migration: traderLinkCommunitiesCoachingDeliveryWorkflowMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0159_platform_coaching_commission_terms.ts", migration: platformCoachingCommissionTermsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0160_platform_coaching_review_request_acceptance.ts", migration: platformCoachingReviewRequestAcceptanceMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0161_platform_coaching_content_delivery_receipts.ts", migration: platformCoachingContentDeliveryReceiptsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0162_platform_coaching_delivery_attempt_history.ts", migration: platformCoachingDeliveryAttemptHistoryMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0163_platform_community_publication_feedback.ts", migration: platformCommunityPublicationFeedbackMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0164_platform_coaching_deletion_archives.ts", migration: platformCoachingDeletionArchivesMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0168_platform_community_destination_publishers.ts", migration: platformCommunityDestinationPublishersMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0169_platform_community_removal_recovery.ts", migration: platformCommunityRemovalRecoveryMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0170_platform_community_publication_revision_actions.ts", migration: platformCommunityPublicationRevisionActionsMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0180_traderlink_coaching_direct_payments.ts", migration: traderLinkCoachingDirectPaymentsMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0181_traderlink_coaching_independent_storage.ts", migration: traderLinkCoachingIndependentStorageMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0182_traderlink_community_admission.ts", migration: traderLinkCommunityAdmissionMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0188_traderlink_coaching_mailbox.ts", migration: traderLinkCoachingMailboxMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0191_traderlink_coaching_message_subjects.ts", migration: traderLinkCoachingMessageSubjectsMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0192_traderlink_coaching_trade_evaluation_templates.ts", migration: traderLinkCoachingTradeEvaluationTemplatesMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0193_traderlink_coaching_profile_photos.ts", migration: traderLinkCoachingProfilePhotosMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0194_traderlink_coaching_review_selection_lifecycle.ts", migration: traderLinkCoachingReviewSelectionLifecycleMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0214_platform_home_page_preference.ts", migration: platformHomePagePreferenceMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0213_watchlist_free_chat_owner_copy.ts", migration: watchlistFreeChatOwnerCopyMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0171_traderlink_community_shared_alerts.ts", migration: traderLinkCommunitySharedAlertsMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0177_traderlink_community_shared_alert_individuals.ts", migration: traderLinkCommunitySharedAlertIndividualsMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0177_traderlink_community_branded_feeds.ts", migration: traderLinkCommunityBrandedFeedsMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0199_traderlink_community_destination_templates.ts", migration: traderLinkCommunityDestinationTemplatesMigration }),
    Object.freeze({ sourcePath: "src/modules/communities/server/database/migrations/0200_traderlink_community_destination_groups.ts", migration: traderLinkCommunityDestinationGroupsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0190_platform_paid_core_partner_prerequisites.ts", migration: platformPaidCorePartnerPrerequisitesMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0196_platform_paid_partner_retained_evidence.ts", migration: platformPaidPartnerRetainedEvidenceMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0197_platform_paid_partner_retention_successors.ts", migration: platformPaidPartnerRetentionSuccessorsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0198_platform_paid_partner_identifying_source_delete_guard.ts", migration: platformPaidPartnerIdentifyingSourceDeleteGuardMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0204_platform_erasure_text_successors.ts", migration: platformErasureTextSuccessorMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0205_platform_paid_partner_retained_principal_seed.ts", migration: seed }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0206_platform_paid_partner_consent_inspection.ts", migration: platformPaidPartnerConsentInspectionMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0208_platform_paid_whop_coverage_evidence.ts", migration: platformPaidWhopCoverageEvidenceMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0209_platform_paid_stripe_connect_billing.ts", migration: platformPaidStripeConnectBillingMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0210_platform_paid_partner_gateway_session.ts", migration: platformPaidPartnerGatewaySessionMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0211_platform_paid_stripe_reauthorization.ts", migration: platformPaidStripeReauthorizationMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0212_platform_paid_stripe_checkout_reviewed_version.ts", migration: platformPaidStripeCheckoutReviewedVersionMigration }),
    Object.freeze({sourcePath:"src/modules/communities/server/database/migrations/0173_traderlink_community_stats.ts",migration:traderLinkCommunityStatsMigration}),
    Object.freeze({sourcePath:"src/modules/communities/server/database/migrations/0174_traderlink_community_stats_history.ts",migration:traderLinkCommunityStatsHistoryMigration}),
    Object.freeze({sourcePath:"src/modules/communities/server/database/migrations/0215_traderlink_community_stats_attribution.ts",migration:traderLinkCommunityStatsAttributionMigration}),
    Object.freeze({sourcePath:"src/modules/platform/server/database/migrations/0216_platform_premium_current_access_events.ts",migration:platformPremiumCurrentAccessEventsMigration}),
    Object.freeze({sourcePath:"src/modules/communities/server/database/migrations/0217_traderlink_community_stats_forward_checkpoints.ts",migration:traderLinkCommunityStatsForwardCheckpointsMigration}),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0218_watchlist_row_visibility.ts", migration: watchlistRowVisibilityMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0219_watchlist_masked_added_date.ts", migration: watchlistMaskedAddedDateMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0220_watchlist_trader_notes_notifications.ts", migration: watchlistTraderNotesNotificationsMigration }),
    Object.freeze({ sourcePath: "src/modules/news/server/database/migrations/0221_news_account_filters_and_saved_views.ts", migration: newsAccountFiltersAndSavedViewsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0222_watchlist_indicators_visibility.ts", migration: watchlistIndicatorsVisibilityMigration }),
    Object.freeze({ sourcePath: "src/modules/news/server/database/migrations/0227_news_article_ingestion_memberships.ts", migration: newsArticleIngestionMembershipsMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0232_platform_member_ai_analysis.ts", migration: memberAiAnalysisMigration }),
    Object.freeze({ sourcePath: "src/modules/platform/server/database/migrations/0226_platform_private_watchlist_named_lists.ts", migration: platformPrivateWatchlistNamedListsMigration }),
  ]);

export const platformMigrationManifest = validatePlatformMigrationManifest(
  platformMigrationFileEntries.map((entry) => entry.migration),
);

const managedTablesByMigrationId: Readonly<Record<string, readonly string[]>> =
  Object.freeze({
    "0216_platform_premium_current_access_events": Object.freeze([]),
    "0217_traderlink_community_stats_forward_checkpoints": Object.freeze(["community_stats_forward_checkpoints"]),
    "0171_traderlink_community_shared_alerts": Object.freeze(["community_alert_discord_authors", "community_shared_alert_blocks", "community_shared_alert_deliveries", "community_shared_alert_events", "community_shared_alert_messages", "community_shared_alert_owner_checks", "community_shared_alert_rate_limits", "community_shared_alert_read_positions", "community_shared_alert_requests", "community_shared_alert_settings"]),
    "0177_traderlink_community_shared_alert_individuals": Object.freeze(["community_alert_publisher_permissions", "community_shared_alert_delivery_parts", "community_shared_alert_routes"]),
    "0173_traderlink_community_stats": Object.freeze(["community_stats_channels", "community_stats_coverage", "community_stats_events", "community_stats_identity_links", "community_stats_members", "community_stats_memberships", "community_stats_roles", "community_stats_settings", "community_stats_settings_audit", "community_stats_source_state", "community_stats_voice_state"]),
    "0174_traderlink_community_stats_history": Object.freeze(["community_stats_history_exclusions", "community_stats_history_jobs", "community_stats_reaction_snapshots"]),
    "0177_traderlink_community_branded_feeds": Object.freeze(["traderlink_community_content_audit", "traderlink_community_content_categories", "traderlink_community_content_page_aliases", "traderlink_community_content_page_metadata_settings", "traderlink_community_content_page_publishers", "traderlink_community_content_pages", "traderlink_community_content_placements", "traderlink_community_content_ticker_details", "traderlink_community_general_content", "traderlink_community_page_allowances", "traderlink_community_swing_posts"]),
    "0199_traderlink_community_destination_templates": Object.freeze(["traderlink_community_category_permissions", "traderlink_community_content_daily_stats", "traderlink_community_content_document_revisions", "traderlink_community_content_documents", "traderlink_community_content_templates", "traderlink_community_legacy_destination_routes", "traderlink_community_watchlist_item_revisions", "traderlink_community_watchlist_items"]),
    "0200_traderlink_community_destination_groups": Object.freeze(["traderlink_community_content_page_roles"]),
    "0190_platform_paid_core_partner_prerequisites": Object.freeze(["partner_alert_agreement_acceptances", "partner_alert_audit_events", "partner_alert_commands", "partner_alert_context_epochs", "partner_alert_deliveries", "partner_alert_ingress_sessions", "partner_alert_mappings", "partner_alert_memberships", "partner_alert_mirrored_parts", "partner_alert_offer_channels", "partner_alert_offers", "partner_alert_partners", "partner_alert_premium_refresh_events", "partner_alert_publishing_agreements", "partner_alert_publishing_memberships", "partner_alert_role_jobs", "partner_alert_source_messages", "partner_alert_source_revisions", "partner_alert_whop_connections", "partner_alert_whop_identities", "partner_alert_whop_inbox", "platform_erasure_gift_authorizations", "platform_erasure_lifecycle_events", "platform_erasure_lifecycles", "platform_erasure_module_operations", "platform_erasure_operation_claims", "platform_erasure_profiles", "platform_premium_authorities", "platform_premium_authority_policies", "platform_premium_complimentary_grants", "platform_premium_complimentary_redactions_v2", "platform_premium_discovery_candidates", "platform_premium_discovery_cooldowns", "platform_premium_discovery_current", "platform_premium_discovery_epochs", "platform_premium_external_cleanup", "platform_premium_identity_fence_events", "platform_premium_native_bindings", "platform_premium_paid_events", "platform_premium_paid_observations", "platform_premium_role_cooldowns", "platform_premium_role_jobs", "platform_premium_role_review", "platform_premium_signer_redaction_protocol"]),
    "0196_platform_paid_partner_retained_evidence": Object.freeze(["partner_alert_retained_commercial_evidence", "partner_alert_retained_operation_evidence"]),
    "0197_platform_paid_partner_retention_successors": Object.freeze(["partner_alert_erasure_claim_successors", "partner_alert_erasure_tombstones", "partner_alert_restore_reapplications", "partner_alert_retention_holds"]),
    "0204_platform_erasure_text_successors": Object.freeze(["platform_erasure_text_successors"]),
    "0206_platform_paid_partner_consent_inspection": Object.freeze(["partner_alert_application_consents", "partner_alert_application_inspections"]),
    "0208_platform_paid_whop_coverage_evidence": Object.freeze(["partner_alert_whop_discovery", "partner_alert_whop_paid_intervals"]),
    "0209_platform_paid_stripe_connect_billing": Object.freeze(["partner_alert_stripe_checkout_claims", "partner_alert_stripe_events", "partner_alert_stripe_onboarding_attempts", "partner_alert_stripe_paid_terms", "partner_alert_stripe_prices", "partner_alert_stripe_review_decisions", "partner_alert_stripe_role_reconciliations", "partner_alert_stripe_sellers"]),
    "0211_platform_paid_stripe_reauthorization": Object.freeze(["partner_alert_stripe_authorizations"]),
    "0215_traderlink_community_stats_attribution": Object.freeze(["community_stats_attribution_state", "community_stats_bot_messages", "community_stats_invite_joins", "community_stats_invite_usage", "community_stats_invites", "community_stats_reaction_refresh", "community_stats_traffic_sources"]),
    "0121_traderlink_communities_identity_permissions": Object.freeze([
      "traderlink_communities",
      "traderlink_community_memberships",
      "traderlink_community_capability_catalog",
      "traderlink_community_roles",
      "traderlink_community_role_capabilities",
      "traderlink_community_member_role_assignments",
      "traderlink_community_discord_role_mappings",
      "traderlink_community_owner_events",
      "traderlink_community_authorization_audit_events",
    ]),
    "0122_traderlink_communities_partner_platform": Object.freeze([
      "traderlink_community_operator_grants",
      "traderlink_community_discord_guild_candidates",
      "traderlink_community_settings",
      "traderlink_community_audiences",
      "traderlink_community_audience_discord_roles",
      "traderlink_community_discord_destinations",
      "traderlink_community_alerts",
      "traderlink_community_watchlist_placements",
      "traderlink_community_coach_profiles",
      "traderlink_community_coaching_plans",
      "traderlink_community_coaching_relationships",
      "traderlink_community_journal_grants",
      "traderlink_community_content_deliveries",
      "traderlink_community_activity_events",
      "traderlink_community_activity_daily_members",
      "traderlink_community_partner_programs",
      "traderlink_community_partner_attributions",
      "traderlink_community_partner_earnings",
      "traderlink_community_partner_billing_events",
      "traderlink_community_coach_fee_rules",
    ]),
    "0124_traderlink_communities_server_watchlists": Object.freeze([
      "traderlink_community_server_watchlists",
      "traderlink_community_server_watchlist_symbols",
      "traderlink_community_network_settings",
    ]),
    "0126_traderlink_communities_workspace_tools": Object.freeze([
      "traderlink_community_alert_templates",
      "traderlink_community_alert_template_fields",
      "traderlink_community_alert_field_values",
      "traderlink_community_coaching_messages",
      "traderlink_community_coaching_trade_reviews",
    ]),
    "0127_traderlink_communities_coaching_workspace": Object.freeze([
      "traderlink_community_coaching_tasks",
      "traderlink_community_coaching_records",
    ]),
    "0128_traderlink_communities_coaching_programs": Object.freeze([
      "traderlink_community_coaching_review_trades",
      "traderlink_community_coaching_sessions",
      "traderlink_community_coaching_teaching_items",
      "traderlink_community_coaching_teaching_students",
      "traderlink_community_coaching_attachments",
      "traderlink_community_coaching_review_replies",
    ]),
    "0129_traderlink_communities_coaching_plan_builder": Object.freeze([
      "traderlink_community_coaching_plan_items",
      "traderlink_community_coaching_plan_journal_scopes",
    ]),
    "0130_traderlink_communities_coaching_service_measurement": Object.freeze([]),
    "0131_traderlink_communities_review_coaching_sections": Object.freeze([]),
    "0143_traderlink_communities_review_workflow": Object.freeze([
      "traderlink_community_coaching_review_actions",
      "traderlink_community_coaching_review_attachment_links",
      "traderlink_community_coaching_review_events",
    ]),
    "0144_traderlink_communities_review_workspace_metadata": Object.freeze([]),
    "0145_traderlink_communities_coaching_delivery_workflow": Object.freeze([
      "traderlink_community_coaching_agreements",
      "traderlink_community_coaching_occurrences",
      "traderlink_community_coaching_access_state",
      "traderlink_community_coaching_notices",
    ]),
    "0159_platform_coaching_commission_terms": Object.freeze([]),
    "0160_platform_coaching_review_request_acceptance": Object.freeze([]),
    "0161_platform_coaching_content_delivery_receipts": Object.freeze([]),
    "0162_platform_coaching_delivery_attempt_history": Object.freeze(["traderlink_community_delivery_attempt_history"]),
    "0163_platform_community_publication_feedback": Object.freeze(["traderlink_community_publication_receipts"]),
    "0164_platform_coaching_deletion_archives": Object.freeze(["community_deletion_archives", "community_deletion_archive_records", "community_deletion_archive_files"]),
    "0168_platform_community_destination_publishers": Object.freeze(["traderlink_community_destination_publishers","traderlink_community_publication_distribution","traderlink_community_destination_audit"]),
    "0169_platform_community_removal_recovery":Object.freeze(["traderlink_community_lifecycle"]),
    "0170_platform_community_publication_revision_actions":Object.freeze(["traderlink_community_publication_revisions","traderlink_community_publication_actions","traderlink_community_publication_action_attempts"]),
    "0180_traderlink_coaching_direct_payments": Object.freeze(["traderlink_coaching_commission_entries","traderlink_coaching_commission_checks","traderlink_coaching_recurring_memberships","traderlink_coaching_paid_billing_cycles","traderlink_coaching_whop_identities","traderlink_coaching_merchant_connections","traderlink_coaching_provider_offers","traderlink_coaching_direct_purchases","traderlink_coaching_direct_checkouts","traderlink_coaching_direct_payment_receipts","traderlink_coaching_direct_payment_inbox","traderlink_coaching_direct_payment_bindings","traderlink_coaching_direct_payment_observations","traderlink_coaching_direct_purchase_funding","traderlink_coaching_direct_service_usage","traderlink_coaching_provider_resource_observations","traderlink_coaching_payment_quote_observations"]),
    "0181_traderlink_coaching_independent_storage": Object.freeze(["traderlink_coaching_contexts","traderlink_coaching_plans","traderlink_coaching_plan_versions","traderlink_coaching_enrollments","traderlink_coaching_accepted_terms","traderlink_coaching_journal_access","traderlink_coaching_reviews","traderlink_coaching_review_trades","traderlink_coaching_work","traderlink_coaching_messages","traderlink_coaching_events","traderlink_coaching_fulfillment_batches","traderlink_coaching_commercial_policies","traderlink_coaching_questions","traderlink_coaching_question_answers","traderlink_coaching_student_notes","traderlink_coaching_student_goals","traderlink_coaching_review_goals","traderlink_coaching_review_images","traderlink_coaching_commercial_enrollments","traderlink_coaching_commission_setup_checks","traderlink_coaching_action_receipts","traderlink_coaching_coach_commission_rates","traderlink_coaching_review_follow_up","traderlink_coaching_review_replies"]),
    "0182_traderlink_community_admission": Object.freeze(["traderlink_community_admission_invitations","traderlink_community_admission_policy_versions","traderlink_community_admission_member_counts","traderlink_community_admission_decisions","traderlink_community_admission_commands"]),
    "0188_traderlink_coaching_mailbox": Object.freeze(["traderlink_coaching_message_legacy","traderlink_coaching_message_read_receipts"]),
    "0191_traderlink_coaching_message_subjects": Object.freeze(["traderlink_coaching_message_subjects"]),
    "0192_traderlink_coaching_trade_evaluation_templates": Object.freeze(["traderlink_coaching_trade_evaluations","traderlink_coaching_evaluation_events"]),
    "0193_traderlink_coaching_profile_photos": Object.freeze(["traderlink_coaching_profile_photos"]),
    "0194_traderlink_coaching_review_selection_lifecycle": Object.freeze([]),
    "0222_watchlist_indicators_visibility": Object.freeze(["platform_watchlist_indicators_visibility", "platform_watchlist_indicators_visibility_audit"]),
    "0220_watchlist_trader_notes_notifications": Object.freeze(["platform_watchlist_notes_notifications", "platform_watchlist_notes_deliveries"]),
    "0218_watchlist_row_visibility": Object.freeze(["platform_watchlist_row_visibility", "platform_watchlist_row_visibility_audit"]),
    "0219_watchlist_masked_added_date": Object.freeze(["platform_watchlist_hidden_added_visibility", "platform_watchlist_hidden_added_visibility_audit"]),
    "0232_platform_member_ai_analysis": Object.freeze(["platform_member_analysis_jobs", "platform_member_analysis_requests", "platform_member_analysis_preferences"]),
    "0227_news_article_ingestion_memberships": Object.freeze(["news_article_source_urls", "news_article_source_events", "news_article_category_memberships"]),
    "0221_news_account_filters_and_saved_views": Object.freeze(["news_press_release_view_preferences", "news_press_release_saved_views"]),
    "0185_news_general_market_news": Object.freeze(["news_general_articles", "news_general_symbols", "news_general_revisions", "news_general_deliveries", "news_general_status"]),
    "0187_journal_chart_entries": Object.freeze(["journal_chart_entries"]),
    "0183_platform_account_erasure_recovery": Object.freeze(["platform_erasure_operations", "platform_erasure_objects", "platform_erasure_history"]),
    "0175_platform_profile_name": Object.freeze(["platform_user_profile_names"]),
    "0176_platform_discord_identity_release": Object.freeze(["platform_discord_released_origins", "platform_discord_identity_releases"]),
    "0172_platform_login_identity_profiles": Object.freeze(["platform_login_identity_profiles"]),
    "0167_platform_membership_addon_amendments": Object.freeze(["platform_membership_addon_amendments"]),
    "0166_platform_multi_provider_login": Object.freeze(["platform_login_credentials", "platform_login_tokens", "platform_login_throttles", "platform_login_verified_emails", "platform_login_identity_events", "platform_login_mail_outbox"]),
    "0165_platform_membership_unified_editor": Object.freeze(["platform_notification_default_on", "platform_membership_page_plans", "platform_membership_discord_retained_access", "platform_membership_usage_carryovers", "platform_membership_editor_drafts", "platform_membership_editor_receipts", "platform_membership_plan_presentations", "platform_membership_feature_usage_anchors", "platform_membership_trial_lineage", "platform_membership_trial_terms"]),

    "0157_platform_membership_feature_copy": Object.freeze(["platform_membership_feature_copy"]),
    "0226_platform_private_watchlist_named_lists": Object.freeze(["platform_private_watchlist_lists", "platform_private_watchlist_list_tickers", "platform_private_watchlist_list_preferences", "platform_private_watchlist_list_saves", "platform_private_watchlist_list_events"]),
    "0158_platform_member_private_watchlists": Object.freeze(["platform_watchlist_plan_policies", "platform_watchlist_plan_policy_plans", "platform_private_watchlist_entries", "platform_private_watchlist_operations", "platform_private_watchlist_plan_periods", "platform_private_watchlist_member_overrides"]),
    "0156_platform_watchlist_premium_support_resistance": Object.freeze(["platform_watchlist_levels_visibility","platform_watchlist_levels_visibility_audit"]),
    "0155_platform_watchlist_premium_access_controls": Object.freeze(["platform_watchlist_analysis_visibility", "platform_watchlist_analysis_visibility_audit"]),
    "0154_platform_premium_swing_plan_authorship": Object.freeze(["platform_swing_plans", "platform_swing_plan_versions", "platform_swing_plan_publications", "platform_swing_plan_deliveries"]),
    "0153_platform_watchlist_category_move_notifications": Object.freeze([
      "platform_watchlist_category_move_intents",
      "platform_watchlist_category_move_deliveries",
    ]),
    "0151_platform_watchlist_x_publications": Object.freeze(["platform_watchlist_x_posts", "platform_watchlist_x_images"]),
    "0149_watchlist_free_chat": Object.freeze(["platform_watchlist_free_chat_preferences", "platform_watchlist_free_chat_posts"]),
    "0148_platform_membership_platform": Object.freeze([
      "platform_membership_feature_definitions",
      "platform_membership_plans",
      "platform_membership_provider_definitions",
      "platform_membership_plan_versions",
      "platform_membership_plan_features",
      "platform_membership_offers",
      "platform_membership_trial_campaigns",
      "platform_membership_provider_subscriptions",
      "platform_membership_entitlements",
      "platform_membership_discord_offer_rules",
      "platform_membership_provider_event_receipts",
      "platform_membership_share_links",
      "platform_membership_share_link_offers",
      "platform_membership_audit_events",
      "platform_membership_claims",
      "platform_membership_version_changes",
      "platform_membership_recurring_grants",
      "platform_membership_feature_policies",
      "platform_membership_trial_checkouts",
    ]),
    "0147_watchlist_potential_gain_posts": Object.freeze(["platform_watchlist_potential_gain_posts"]),
    "0146_watchlist_owner_review_notifications": Object.freeze(["platform_watchlist_owner_review_deliveries"]),
    "0139_platform_premium_swing_idea_visit_events": Object.freeze(["platform_premium_swing_idea_visit_events"]),
    "0140_news_market_halt_discord_deliveries": Object.freeze(["news_market_halt_discord_deliveries"]),
    "0142_news_reverse_split_alerts": Object.freeze([
      "news_reverse_split_sources", "news_reverse_split_events", "news_reverse_split_runtime",
      "news_reverse_split_digests", "news_reverse_split_discord_deliveries",
      "news_reverse_split_notification_preferences", "news_reverse_split_notification_deliveries",
    ]),
    "0137_platform_watchlist_publication_notifications": Object.freeze(["platform_watchlist_notification_intents", "platform_watchlist_notification_preferences", "platform_watchlist_notification_events", "platform_watchlist_notification_deliveries"]),
    "0136_shared_trade_analyzer_owner_exemptions": Object.freeze([
      "level_analysis_owner_exemption_events", "level_analysis_owner_exempt_acquisitions",
    ]),
    "0134_daily_trade_analyzer_trend_momentum_history": Object.freeze([
      "level_analysis_indicator_history_requests",
    ]),
    "0135_daily_trade_analyzer_manual_retry_requests": Object.freeze([
      "level_analysis_manual_retry_requests", "level_analysis_manual_retry_acquisitions", "level_analysis_manual_retry_history_requests",
    ]),
    "0001_platform_identity": Object.freeze([
      "platform_users",
      "platform_workspaces",
      "platform_workspace_memberships",
    ]),
    "0002_journal_account_boundary": Object.freeze([
      "journal_accounts",
      "journal_account_source_identities",
    ]),
    "0003_journal_import_evidence": Object.freeze([
      "journal_instruments",
      "journal_import_batches",
      "journal_import_events",
      "journal_source_rows",
      "journal_source_row_issues",
      "journal_source_coverage_intervals",
      "journal_position_facts",
    ]),
    "0004_journal_execution_ledger": Object.freeze([
      "journal_executions",
      "journal_execution_versions",
      "journal_execution_provenance",
      "journal_execution_identity_aliases",
    ]),
    "0005_journal_data_decisions": Object.freeze([
      "journal_data_decisions",
      "journal_data_decision_events",
    ]),
    "0006_journal_round_trip_projection": Object.freeze([
      "journal_chain_rebuilds",
      "journal_round_trips",
      "journal_round_trip_versions",
      "journal_round_trip_execution_allocations",
      "journal_round_trip_identity_aliases",
      "journal_trading_days",
    ]),
    "0007_journal_annotations": Object.freeze([
      "journal_rules",
      "journal_rule_versions",
      "journal_rule_lifecycle_events",
      "journal_rule_reviews",
      "journal_rule_review_versions",
      "journal_tags",
      "journal_tag_versions",
      "journal_round_trip_tag_assignments",
      "journal_round_trip_tag_assignment_events",
      "journal_daily_notes",
      "journal_daily_note_revisions",
      "journal_round_trip_notes",
      "journal_round_trip_note_revisions",
    ]),
    "0008_journal_analytics_saved_views": Object.freeze([
      "journal_analytics_saved_views",
      "journal_analytics_saved_view_versions",
    ]),
    "0009_level_analysis_candle_review": Object.freeze([
      "level_analysis_market_data_requests",
      "level_analysis_normalized_candle_sets",
      "level_analysis_normalized_candles",
      "journal_round_trip_candle_reviews",
      "journal_round_trip_candle_review_versions",
    ]),
    "0010_level_analysis_deliveries": Object.freeze([
      "level_analysis_deliveries",
      "level_analysis_delivery_symbol_facts",
    ]),
    "0011_journal_level_analysis_links": Object.freeze([
      "journal_round_trip_level_analysis_links",
      "journal_round_trip_level_analysis_link_versions",
    ]),
    "0012_platform_authentication_identities": Object.freeze([
      "platform_auth_identities",
      "platform_auth_sessions",
    ]),
    "0013_academy_progress": Object.freeze([
      "academy_lesson_completion_events",
      "academy_lesson_completions",
    ]),
    "0014_watchlist_storage": Object.freeze([
      "live_watchlist_symbols",
      "live_watchlist_health",
      "live_watchlist_archives",
    ]),
    "0015_news_content": Object.freeze([
      "news_articles",
      "news_article_versions",
    ]),
    "0016_affiliate_attribution": Object.freeze([
      "affiliate_invites",
      "affiliate_attributions",
    ]),
    "0017_platform_discord_memberships": Object.freeze([
      "platform_discord_memberships",
    ]),
    "0018_platform_hosted_transfer_events": Object.freeze([
      "platform_hosted_transfer_events",
    ]),
    "0019_platform_administration": Object.freeze([
      "platform_operator_grants",
      "platform_admin_audit_events",
      "platform_operational_events",
    ]),
    "0020_journal_import_operations": Object.freeze([
      "journal_import_instrumentation_epochs",
      "journal_import_attempts",
      "journal_import_attempt_events",
      "journal_statement_format_candidates",
      "journal_statement_format_candidate_events",
      "journal_statement_format_candidate_aliases",
      "journal_statement_format_observations",
      "journal_statement_support_objects",
      "journal_statement_support_consents",
      "journal_statement_support_consent_events",
    ]),
    "0021_journal_trade_tracking_and_reconciliation": Object.freeze([
      "journal_trade_style_plans",
      "journal_trade_style_plan_events",
      "journal_swing_daily_notes",
      "journal_swing_daily_note_revisions",
      "journal_manual_trade_boundary_assertions",
      "journal_execution_reconciliation_sets",
      "journal_execution_reconciliation_members",
      "journal_execution_reconciliation_events",
      "journal_data_decision_event_action_extensions",
    ]),
    "0022_journal_trading_day_reviews": Object.freeze([
      "journal_trading_day_reviews",
      "journal_trading_day_review_events",
    ]),
    "0023_daily_trade_yahoo_analyzer": Object.freeze([
      "level_analysis_market_session_sets",
      "level_analysis_market_session_set_versions",
      "level_analysis_market_session_candles",
      "level_analysis_daily_trade_jobs",
      "journal_round_trip_daily_trade_analyses",
      "journal_round_trip_daily_trade_analysis_versions",
      "journal_round_trip_daily_trade_analysis_event_snapshots",
      "journal_round_trip_daily_trade_analysis_post_exit_paths",
    ]),
    "0024_platform_currency_preferences": Object.freeze([
      "platform_user_preferences",
      "platform_fx_rate_observations",
    ]),
    "0025_coach_weekly_reviews": Object.freeze([
      "coach_weekly_review_schedules",
      "coach_weekly_review_requests",
      "coach_weekly_issued_reviews",
    ]),
    "0026_coach_monthly_reviews": Object.freeze([
      "coach_review_delivery_settings",
      "coach_monthly_review_settings",
      "coach_monthly_review_requests",
      "coach_monthly_issued_reviews",
    ]),
    "0027_coach_ai_generation_cost_tracking": Object.freeze([
      "coach_ai_provider_settings",
      "coach_ai_generation_cost_receipts",
    ]),
    "0028_coach_ai_review_generation_attempts": Object.freeze([
      "coach_ai_review_generation_attempts",
      "coach_ai_review_generation_attempt_receipts",
    ]),
    "0029_coach_ai_chat_foundation": Object.freeze([
      "coach_ai_chat_conversations",
      "coach_ai_chat_messages",
      "coach_ai_chat_answer_snapshots",
      "coach_ai_chat_generation_receipts",
      "coach_ai_manual_entry_drafts",
      "coach_ai_daily_companion_interactions",
      "coach_ai_archive_events",
    ]),
    "0030_coach_ai_chat_provider_controls": Object.freeze([
      "coach_ai_chat_provider_settings",
      "coach_ai_feature_controls",
      "coach_ai_chat_generation_attempts",
    ]),
    "0031_coach_ai_chat_setting_change_drafts": Object.freeze([
      "coach_ai_review_delivery_change_drafts",
    ]),
    "0032_coach_ai_review_provider_controls": Object.freeze([
      "coach_ai_review_generation_control_reservations",
    ]),
    "0033_platform_moomoo_connections": Object.freeze([
      "platform_broker_connections",
    ]),
    "0034_platform_moomoo_reconnection": Object.freeze([]),
    "0035_platform_reporting_currency_coverage": Object.freeze([]),
    "0036_daily_trade_moomoo_analyzer": Object.freeze([]),
    "0037_coach_ai_review_periods_v2": Object.freeze([
      "coach_ai_review_account_settings_v2",
      "coach_ai_review_account_setting_revisions_v2",
      "coach_ai_review_period_requests_v2",
      "coach_ai_review_generation_attempts_v2",
      "coach_ai_review_generation_control_reservations_v2",
      "coach_ai_issued_reviews_v2",
      "coach_ai_review_generation_attempt_receipts_v2",
      "coach_ai_review_carry_consumptions_v2",
    ]),
    "0038_daily_trade_exact_turnover": Object.freeze([]),
    "0039_coach_us_equities_review_calendars": Object.freeze([
      "coach_us_equities_calendar_snapshots",
      "coach_us_equities_calendar_verification_attempts",
      "coach_us_equities_calendar_verification_state",
    ]),
    "0040_daily_trade_path_materialization": Object.freeze([
      "journal_round_trip_daily_trade_analysis_path_summaries",
      "journal_round_trip_daily_trade_analysis_profit_opportunities",
    ]),
    "0041_coach_ai_review_reservation_scope_trigger": Object.freeze([]),
    "0042_daily_trade_pattern_context_v2": Object.freeze([]),
    "0043_coach_ai_review_timing_modes": Object.freeze([]),
    "0044_coach_ai_review_scheduler_health_v2": Object.freeze([
      "coach_ai_review_scheduler_runs_v2",
    ]),
    "0045_platform_whop_ai_review_entitlements": Object.freeze([
      "platform_whop_user_links",
      "platform_whop_membership_projections",
      "platform_whop_webhook_receipts",
    ]),
    "0046_coach_ai_review_cached_input_pricing": Object.freeze([]),
    "0047_moomoo_execution_import_foundation": Object.freeze([
      "journal_daily_tracker_settings",
      "journal_trade_analyzer_entitlement_intervals",
      "journal_broker_account_links",
      "journal_broker_import_jobs",
      "journal_broker_import_ranges",
      "journal_broker_fill_receipts",
      "journal_broker_import_coverage",
    ]),
    "0048_platform_whop_ai_review_reconciliation": Object.freeze([
      "platform_whop_reconciliation_runs",
    ]),
    "0049_coach_ai_review_rolling_spend_guard": Object.freeze([
      "coach_ai_review_budget_controls",
    ]),
    "0050_coach_ai_review_subscriber_budget_safeguards": Object.freeze([]),
    "0051_coach_ai_review_cache_write_accounting": Object.freeze([]),
    "0052_journal_rule_review_notes": Object.freeze([]),
    "0053_platform_notifications": Object.freeze([
      "platform_notifications",
      "platform_notification_receipts",
      "platform_notification_delivery_preferences",
    ]),
    "0054_journal_ai_import_repair": Object.freeze([
      "journal_ai_import_repair_jobs",
    ]),
    "0055_coach_ai_chat_action_drafts": Object.freeze([
      "coach_ai_chat_action_drafts",
    ]),
    "0059_daily_trade_pattern_occurrences": Object.freeze([
      "journal_round_trip_daily_trade_analysis_pattern_occurrences",
    ]),
    "0060_trade_explorer_comparison_studies": Object.freeze([
      "journal_trade_explorer_comparison_studies",
      "journal_trade_explorer_comparison_study_versions",
    ]),
    "0061_journal_rule_ideas": Object.freeze([
      "journal_rule_ideas",
      "journal_rule_idea_versions",
    ]),
    "0063_platform_notification_coverage": Object.freeze([]),
    "0064_platform_web_push": Object.freeze([
      "platform_web_push_subscriptions",
      "platform_web_push_deliveries",
    ]),
    "0065_coach_ai_review_insight_persistence": Object.freeze([
      "coach_ai_review_generation_contract_state",
      "coach_ai_review_dispatch_recovery_state",
      "coach_ai_review_insight_snapshots",
      "coach_ai_review_insight_provider_dispatches",
      "coach_ai_issued_reviews_v3",
      "coach_ai_review_insight_selection_audits",
    ]),
    "0066_coach_ai_review_authored_output": Object.freeze([
      "coach_ai_review_authored_snapshots_v4",
      "coach_ai_review_authored_provider_calls_v4",
      "coach_ai_issued_reviews_v4",
    ]),
    "0067_coach_ai_chat_relationship_memory": Object.freeze([
      "coach_ai_relationship_memory_settings",
      "coach_ai_relationship_memories",
      "coach_ai_relationship_memory_versions",
      "coach_ai_relationship_memory_events",
    ]),
    "0071_coach_ai_chat_quality_feedback": Object.freeze([
      "coach_ai_chat_quality_cases",
      "coach_ai_chat_quality_events",
    ]),
    "0070_news_press_release_dashboard": Object.freeze([
      "news_article_read_receipts",
      "news_press_release_push_preferences",
      "news_press_release_push_deliveries",
    ]),
    "0072_news_market_halt_alerts": Object.freeze([
      "news_market_halt_preferences",
      "news_market_halt_muted_tickers",
      "news_market_halt_events",
      "news_market_halt_push_deliveries",
    ]),
    "0073_news_market_halt_daily_mutes": Object.freeze([]),
    "0074_journal_multi_tracker_statement_imports": Object.freeze([]),
    "0075_journal_swing_position_plans": Object.freeze([]),
    "0076_community_watchlists": Object.freeze([
      "community_profiles",
      "community_watchlists",
      "community_watchlist_tickers",
      "community_watchlist_publications",
    ]),
    "0077_platform_dashboard_member_access": Object.freeze([
      "platform_dashboard_member_access_settings",
      "platform_dashboard_member_access_events",
    ]),
    "0078_platform_session_client_labels": Object.freeze([]),
    "0079_news_week_ahead": Object.freeze([
      "news_week_ahead_issues",
      "news_week_ahead_issue_versions",
    ]),
    "0080_platform_market_news_notifications": Object.freeze([]),
    "0082_community_watchlist_follows": Object.freeze([
      "community_watchlist_follows",
    ]),
    "0083_platform_notification_remote_delivery": Object.freeze([
      "platform_notification_email_addresses",
      "platform_notification_remote_deliveries",
    ]),
    "0084_platform_broker_connection_attempts": Object.freeze([
      "platform_broker_connection_attempts",
      "platform_user_control_audit_events",
    ]),
    "0085_journal_manual_entry_failures": Object.freeze([
      "journal_manual_entry_failures",
    ]),
    "0086_community_profiles": Object.freeze([
      "community_profile_follows",
    ]),
    "0087_community_ticker_company_facts": Object.freeze([
      "community_ticker_company_facts",
    ]),
    "0088_platform_newsletter_opt_in": Object.freeze([
      "platform_newsletter_contacts",
    ]),
    "0089_platform_stock_levels_usage": Object.freeze([
      "platform_stock_levels_usage",
    ]),
    "0090_platform_stock_levels_saved_maps": Object.freeze([
      "platform_stock_levels_saved_maps",
    ]),
    "0091_platform_stock_levels_activity": Object.freeze([
      "platform_stock_levels_activity",
    ]),
    "0092_platform_watchlist_usage": Object.freeze([
      "platform_watchlist_usage_events",
    ]),
    "0093_platform_watchlist_usage_presence_signals": Object.freeze([
      "platform_watchlist_usage_presence",
    ]),
    "0094_platform_moomoo_oauth_pending_attempts": Object.freeze([
      "platform_moomoo_oauth_pending_attempts",
    ]),
    "0095_journal_demo_trade_data": Object.freeze([
      "journal_demo_pack_versions",
      "journal_demo_accounts",
      "journal_demo_invitations",
      "journal_demo_execution_provenance",
    ]),
    "0096_journal_demo_pack_applications": Object.freeze([
      "journal_demo_pack_applications",
      "journal_demo_pack_application_execution_provenance",
    ]),
    "0098_journal_demo_lifecycle": Object.freeze([
      "journal_demo_lifecycle",
    ]),
    "0099_daily_trade_execution_mismatches": Object.freeze([
      "journal_round_trip_daily_trade_execution_mismatch_sets",
      "journal_round_trip_daily_trade_execution_mismatches",
      "journal_round_trip_daily_trade_execution_mismatch_confirmations",
    ]),
    "0104_news_market_halt_scheduler_health": Object.freeze([
      "news_market_halt_scheduler_runs",
    ]),
    "0100_journal_workspace_trade_library_projection": Object.freeze([
      "journal_workspace_trade_library_projection_revisions",
      "journal_workspace_trade_library_projections",
    ]),
    "0111_journal_shared_notes": Object.freeze([
      "platform_user_current_focuses",
      "platform_user_note_types",
      "journal_categorized_notes",
      "journal_categorized_note_revisions",
    ]),
    "0112_journal_trading_day_tags": Object.freeze([
      "journal_trading_day_tag_assignments",
      "journal_trading_day_tag_assignment_events",
    ]),
    "0113_journal_workspace_rule_results_card": Object.freeze([
      "journal_workspace_rule_results_card_preferences",
    ]),
    "0114_journal_workspace_pr_scanner_card": Object.freeze([
      "journal_workspace_pr_scanner_card_preferences",
    ]),
    "0116_journal_manual_fee_input_state": Object.freeze([]),
    "0117_trade_explorer_saved_views": Object.freeze([
      "journal_trade_explorer_saved_views",
      "journal_trade_explorer_saved_view_versions",
    ]),
    "0118_journal_logical_trades": Object.freeze([
      "journal_logical_trades",
      "journal_logical_trade_versions",
      "journal_logical_trade_version_members",
      "journal_active_logical_trade_memberships",
      "journal_logical_trade_events",
    ]),
    "0119_shared_trade_analyzer_beta": Object.freeze([
      "level_analysis_shared_analyzer_settings",
      "level_analysis_user_allowance_cycles",
      "level_analysis_user_allowance_overrides",
      "level_analysis_user_allowance_resets",
      "level_analysis_shared_analyzer_admin_events",
      "journal_logical_trade_daily_analyses",
      "journal_logical_trade_daily_analysis_versions",
      "level_analysis_logical_trade_jobs",
      "level_analysis_analyzer_reservations",
      "level_analysis_analyzer_acquisitions",
      "level_analysis_analyzer_correction_opportunities",
      "journal_logical_trade_notes",
      "journal_logical_trade_note_events",
      "journal_logical_trade_tag_assignments",
      "journal_logical_trade_rule_reviews",
      "journal_logical_trade_tag_assignment_events",
      "journal_logical_trade_rule_review_events",
    ]),
    "0120_journal_workspace_top_tickers_card": Object.freeze([
      "journal_workspace_top_tickers_card_preferences",
    ]),
    "0121_news_market_halt_delivery_lifecycle": Object.freeze([
      "news_market_halt_ticker_day_alert_sequences",
    ]),
    "0133_platform_watchlist_daily_recaps": Object.freeze([
      "platform_watchlist_recap_candidates",
      "platform_watchlist_recap_evidence_revisions",
      "platform_watchlist_recap_draft_revisions",
      "platform_watchlist_recap_reviews",
      "platform_watchlist_recap_corrections",
      "platform_watchlist_recap_compositions",
      "platform_watchlist_recap_composition_items",
      "platform_watchlist_recap_composition_revisions",
      "platform_watchlist_recap_post_attempts",
    ]),
  });

export function expectedPlatformTableNamesForPrefix(
  appliedMigrationCount: number,
): ReadonlySet<string> {
  const names = new Set<string>();
  if (appliedMigrationCount > 0) names.add("platform_schema_migrations");
  for (const migration of platformMigrationManifest.slice(0, appliedMigrationCount)) {
    for (const tableName of managedTablesByMigrationId[migration.migrationId] ?? []) {
      names.add(tableName);
    }
  }
  return names;
}

export function expectedPlatformDomainTableNamesForPrefix(
  appliedMigrationCount: number,
): readonly string[] {
  return Object.freeze(
    platformMigrationManifest
      .slice(0, appliedMigrationCount)
      .flatMap((migration) => managedTablesByMigrationId[migration.migrationId] ?? []),
  );
}

export const platformOwnershipFoundationDomainTableNames = Object.freeze([
  "platform_users",
  "platform_workspaces",
  "platform_workspace_memberships",
  "journal_accounts",
  "journal_account_source_identities",
]);

export const currentPlatformDomainTableNames =
  expectedPlatformDomainTableNamesForPrefix(platformMigrationManifest.length);

export const currentPlatformTableNames = expectedPlatformTableNamesForPrefix(
  platformMigrationManifest.length,
);
