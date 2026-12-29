package models

import "testing"

func TestGovernanceAndOperationalRoleDefaultsExcludeFinancialExecution(t *testing.T) {
	for role, permissions := range map[string]map[string]bool{
		RolePlatformOwner:       RoleDomainPermissions[RolePlatformOwner],
		RolePlatformAdmin:       RoleDomainPermissions[RolePlatformAdmin],
		RoleOperationsAdmin:     RoleDomainPermissions[RoleOperationsAdmin],
		RoleCustomerSupportLead: RoleDomainPermissions[RoleCustomerSupportLead],
		RoleSupportAgent:        RoleDomainPermissions[RoleSupportAgent],
	} {
		for _, permission := range []string{"finance", "finance:manage", "profit", "transactions", "refunds", "withdrawals"} {
			if permissions[permission] {
				t.Errorf("role %q has default financial permission %q", role, permission)
			}
		}
	}
}

func TestFinanceSupportRoleCannotProcessRefundsOrMembershipChangesByDefault(t *testing.T) {
	permissions := RoleDomainPermissions[RoleFinanceSupportAgent]
	for _, permission := range []string{"refunds", "seller_upgrades", "buyer_upgrades", "finance:manage"} {
		if permissions[permission] {
			t.Errorf("finance support role has default permission %q", permission)
		}
	}
	if !permissions["transactions"] {
		t.Error("finance support role should retain transaction-status visibility")
	}
}

func TestFinanceRoleRetainsExplicitFinanceResponsibilities(t *testing.T) {
	permissions := RoleDomainPermissions[RoleFinanceDirector]
	for _, permission := range []string{"finance", "finance:manage", "profit", "transactions"} {
		if !permissions[permission] {
			t.Errorf("finance director is missing default permission %q", permission)
		}
	}
}

func TestSupportCanRequestRefundReviewWithoutApprovalAuthority(t *testing.T) {
	for _, role := range []string{RoleSupportAgent, RoleCustomerSupportLead, RoleDisputeRefundOfficer} {
		permissions := RoleDomainPermissions[role]
		if !permissions["finance.refunds.request"] {
			t.Errorf("role %q should be able to request refund review", role)
		}
		if permissions["finance.refunds.approve"] || permissions["admin.approvals.decide"] {
			t.Errorf("role %q must not approve refund requests by default", role)
		}
	}
}

func TestSupportRolesCanReadSellerAccountsButCannotChangeSellerStatus(t *testing.T) {
	for _, role := range []string{RoleSupportAgent, RoleCustomerSupportLead} {
		permissions := RoleDomainPermissions[role]
		if !permissions["sellers"] {
			t.Errorf("role %q should retain seller-account lookup", role)
		}
		if permissions["sellers.status.manage"] {
			t.Errorf("role %q must not change seller account status by default", role)
		}
		if permissions["appeals"] {
			t.Errorf("role %q must not browse unrestricted appeal cases by default", role)
		}
	}
	if !RoleDomainPermissions[RoleOperationsAdmin]["sellers.status.manage"] {
		t.Error("operations administrators should be able to manage seller status")
	}
}

func TestSupportRolesCannotDecideAppealsOrRefunds(t *testing.T) {
	for _, role := range []string{RoleSupportAgent, RoleCustomerSupportLead} {
		permissions := RoleDomainPermissions[role]
		for _, permission := range []string{"appeals.review", "refunds.review", "finance.refunds.execute"} {
			if permissions[permission] {
				t.Errorf("support role %q has decision/execution permission %q", role, permission)
			}
		}
	}
	if !RoleDomainPermissions[RoleAppealsOfficer]["appeals.review"] {
		t.Error("appeals officer is missing appeal review permission")
	}
	if !RoleDomainPermissions[RoleDisputeRefundOfficer]["refunds.review"] {
		t.Error("dispute/refund officer is missing refund review permission")
	}
	if RoleDomainPermissions[RoleDisputeRefundOfficer]["finance.refunds.execute"] {
		t.Error("dispute/refund officer must not execute refunds by default")
	}
}

func TestModerationDecisionsAreSeparateFromReportVisibility(t *testing.T) {
	for _, role := range []string{RoleContentModerator, RoleModerator, RoleAppealsOfficer, RoleSecurityAdmin, RoleSOCAnalyst, RoleFraudInvestigator} {
		permissions := RoleDomainPermissions[role]
		if !permissions["trust_safety.review"] {
			t.Errorf("role %q is missing trust & safety review permission", role)
		}
	}
	for _, role := range []string{RoleGovComplianceOfficer, RoleLegalCounsel, RoleSupportAgent, RoleCustomerSupportLead, RoleOperationsAdmin} {
		if RoleDomainPermissions[role]["trust_safety.review"] {
			t.Errorf("role %q should not decide trust & safety reports by default", role)
		}
	}
	for _, role := range []string{RoleSupportAgent, RoleCustomerSupportLead, RoleOperationsAdmin, RoleDisputeRefundOfficer} {
		if RoleDomainPermissions[role]["appeals.review"] {
			t.Errorf("role %q should not decide appeals by default", role)
		}
	}
}

func TestExecutiveOverviewPermissionIsScopedToExecutiveRoles(t *testing.T) {
	for _, role := range []string{RolePlatformOwner, RoleGovComplianceOfficer, RoleLegalCounsel, RoleHRDirector, RoleFinanceDirector} {
		if !RoleDomainPermissions[role]["executive.overview.read"] {
			t.Errorf("executive role %q is missing executive.overview.read", role)
		}
	}
	for _, role := range []string{RoleSupportAgent, RoleOperationsAdmin, RolePlatformAdmin} {
		if RoleDomainPermissions[role]["executive.overview.read"] {
			t.Errorf("non-executive role %q has executive.overview.read by default", role)
		}
	}
}

func TestApprovalAuthorityIsGrantedToSeparateFinanceAndGovernanceRoles(t *testing.T) {
	for _, role := range []string{RoleFinanceDirector, RoleTransactionAuditor} {
		permissions := RoleDomainPermissions[role]
		if !permissions["finance.refunds.approve"] || !permissions["admin.approvals.decide"] {
			t.Errorf("role %q is missing its explicit approval permissions", role)
		}
	}
	if RoleDomainPermissions[RolePlatformOwner]["admin.approvals.decide"] {
		t.Error("platform owner must not receive implicit approval decision authority")
	}
}

func TestApprovalPermissionRegistryContainsNoDuplicateKeys(t *testing.T) {
	seen := make(map[string]struct{}, len(AllAdminPermissions))
	for _, permission := range AllAdminPermissions {
		if _, exists := seen[permission]; exists {
			t.Errorf("duplicate permission key %q", permission)
		}
		seen[permission] = struct{}{}
	}
}
