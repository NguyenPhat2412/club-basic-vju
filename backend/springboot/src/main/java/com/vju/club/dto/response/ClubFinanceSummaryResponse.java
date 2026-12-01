package com.vju.club.dto.response;

import java.util.List;

public record ClubFinanceSummaryResponse(
        long totalIncomeVnd,
        long totalExpenseVnd,
        long balanceVnd,
        long pendingCount,
        List<ClubFinanceTransactionResponse> items
) {}
