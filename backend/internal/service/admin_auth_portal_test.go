package service

import (
	"testing"

	"github.com/your-org/used-tools-marketplace/internal/models"
)

func TestValidatePortalAccessKeepsPrimaryConsoleRolesSeparate(t *testing.T) {
	tests := []struct {
		name        string
		role        string
		portal      string
		wantAllowed bool
	}{
		{name: "executive governance", role: models.RoleGovComplianceOfficer, portal: "executive", wantAllowed: true},
		{name: "platform taxonomy", role: models.RoleTaxonomyArchitect, portal: "platform", wantAllowed: true},
		{name: "operations inspection", role: models.RoleProductInspectionOfficer, portal: "operations", wantAllowed: true},
		{name: "transaction auditor belongs to operations", role: models.RoleTransactionAuditor, portal: "operations", wantAllowed: true},
		{name: "tax controller belongs to operations", role: models.RoleTaxController, portal: "operations", wantAllowed: true},
		{name: "referral director belongs to operations finance", role: models.RoleReferralDirector, portal: "operations", wantAllowed: true},
		{name: "security investigation", role: models.RoleFraudInvestigator, portal: "security", wantAllowed: true},
		{name: "moderation", role: models.RoleContentModerator, portal: "moderation", wantAllowed: true},
		{name: "appeals officer belongs to moderation", role: models.RoleAppealsOfficer, portal: "moderation", wantAllowed: true},
		{name: "appeals officer is not operations", role: models.RoleAppealsOfficer, portal: "operations", wantAllowed: false},
		{name: "support", role: models.RoleSupportAgent, portal: "support", wantAllowed: true},
		{name: "vip director belongs to support", role: models.RoleVIPAccountDirector, portal: "support", wantAllowed: true},
		{name: "vip director is not platform administrator", role: models.RoleVIPAccountDirector, portal: "platform", wantAllowed: false},
		{name: "support agent is not security", role: models.RoleSupportAgent, portal: "security", wantAllowed: false},
		{name: "moderator is not operations", role: models.RoleContentModerator, portal: "operations", wantAllowed: false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := ValidatePortalAccess(tt.role, tt.portal)
			if gotAllowed := err == nil; gotAllowed != tt.wantAllowed {
				t.Fatalf("ValidatePortalAccess(%q, %q) allowed = %t, want %t (error: %v)", tt.role, tt.portal, gotAllowed, tt.wantAllowed, err)
			}
		})
	}
}
